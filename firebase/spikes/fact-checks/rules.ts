/**
 * Two ways for the server to check every changed fact. Trial rules only: the app does not use them.
 * Both run the same checks, so what they can carry can be compared. See measure.ts.
 */
const SHARED = String.raw`
    function base(id) { return /databases/$(database)/documents/characters/$(id); }
    function memberPath(uid) { return /databases/$(database)/documents/members/$(uid); }
    function canEdit(id) {
      return request.auth != null && exists(memberPath(request.auth.uid))
        && (get(base(id)).data.ownerUid == request.auth.uid || get(memberPath(request.auth.uid)).data.role == 'admin');
    }

    function text(v, max) { return v is string && v.size() <= max; }
    function whole(v, low, high) { return v is int && v >= low && v <= high; }
    function gear(v) {
      return v == null || (v.keys().hasOnly(['name', 'itemId', 'suffix', 'note']) && text(v.name, 120) && v.name.size() > 0
        && (!('itemId' in v) || whole(v.itemId, 1, 1000000000))
        && (!('suffix' in v) || text(v.suffix, 120)) && (!('note' in v) || text(v.note, 500)));
    }
    function skill(v) {
      return v is list && v.size() == 2 && whole(v[0], 0, 1000) && whole(v[1], 0, 1000) && v[0] <= v[1];
    }
    // Rules cannot loop over the objectives, so only their number is checked.
    function logEntry(v) {
      return v == null || (v.keys().hasOnly(['title', 'level', 'objectives']) && text(v.title, 200) && v.title.size() > 0
        && (!('level' in v) || whole(v.level, 0, 100))
        && (!('objectives' in v) || (v.objectives is list && v.objectives.size() <= 20)));
    }
    function sheetValue(key, v) {
      return key == 'level' ? whole(v, 1, 60)
        : key == 'location' ? text(v, 120)
        : key.matches("gear\\.(Head|Neck|Shoulders|Back|Chest|Shirt|Tabard|Wrists|Hands|Waist|Legs|Feet|Ring 1|Ring 2|Trinket 1|Trinket 2|Main hand|Off-hand|Wand|Relic)") ? gear(v)
        : key.matches("skill\\.[A-Za-z][A-Za-z0-9 :,'’()/-]{0,79}") ? skill(v)
        : key.matches("talent\\.[A-Za-z][A-Za-z0-9 :,'’()/-]{0,79}") ? whole(v, 0, 5)
        : key.matches("spell\\.[A-Za-z][A-Za-z0-9 :,'’()/-]{0,79}") && text(v, 60);
    }
    function questValue(key, v, source) {
      return key.matches("done\\.([0-9]{1,9}|legacy:[a-z0-9-]{1,80})") ? v is bool && (v || source == 'player')
        : key.matches("log\\.([0-9]{1,9}|legacy:[a-z0-9-]{1,80})") && logEntry(v);
    }
    function goalValue(key, v) {
      return key.matches("(zone|route)\\.[a-z0-9-]{1,80}") ? v is bool
        : key.matches("recipe\\.[0-9]{1,9}") ? (v == null || v in ['wanted', 'learned'])
        : key.matches("session\\.[a-z0-9-]{1,60}") ? (v == null || text(v, 1000))
        : key == 'note' && text(v, 4000);
    }
    function valueFits(section, key, v, source) {
      return section == 'sheet' ? sheetValue(key, v) : section == 'quests' ? questValue(key, v, source) : goalValue(key, v);
    }
    function pastTime(t) { return t is timestamp && t <= request.time + duration.value(5, 'm'); }
    function lastSeen(f) { return 'settledAt' in f && (f.observedAt == null || f.settledAt > f.observedAt) ? f.settledAt : f.observedAt; }

    // Newest wins. An equal or unknown time needs the owner's decision, recorded as settledAt.
    function wins(f, old) {
      return old == null || 'settledAt' in f
        || (f.observedAt != null && (lastSeen(old) == null ? f.value == old.value : f.observedAt > lastSeen(old)));
    }
    function factFits(section, key, f, old, updateId, update) {
      return f.keys().hasOnly(['value', 'observedAt', 'settledAt', 'source', 'confidence', 'updateId'])
        && f.keys().hasAll(['value', 'observedAt', 'source', 'confidence', 'updateId'])
        && f.updateId == updateId && f.source == update.source && f.confidence in ['confirmed', 'uncertain']
        && (f.observedAt == null || pastTime(f.observedAt))
        && (!('settledAt' in f) || pastTime(f.settledAt))
        && valueFits(section, key, f.value, f.source)
        && wins(f, old);
    }
    match /members/{uid} { allow read: if true; }
`;
const wrap = (body: string) => `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {${SHARED}${body}
  }
}`;

/** A: facts stay together in one document per section. The rules check up to \`limit\` changed facts one by one. */
export const limited = (limit: number) => wrap(String.raw`
    match /characters/{id} {
      allow read: if true;
      function update(u) { return getAfter(/databases/$(database)/documents/characters/$(id)/updates/$(u)).data; }

      match /state/{section} {
        allow read: if true;
        function allFit(keys, after, before, u, record) {
          return keys.size() <= ${limit}
${Array.from({ length: limit }, (_, i) => `            && (keys.size() <= ${i} || factFits(section, keys[${i}], after[keys[${i}]], before.get(keys[${i}], null), u, record))`).join('\n')};
        }
        function recorded(was, now, u, record) {
          let before = record.before[section];
          let after = record.after[section];
          let touched = now.diff(was).affectedKeys();
          return touched.size() > 0
            && before.keys().toSet() == touched.intersection(was.keys().toSet())
            && after.keys().toSet() == touched
            && was.diff(before).unchangedKeys() == before.keys().toSet()
            && now.diff(after).unchangedKeys() == after.keys().toSet()
            && allFit(after.keys(), after, before, u, record);
        }
        function common(d) {
          return canEdit(id) && section in ['sheet', 'quests', 'goals']
            && d.keys().hasOnly(['revision', 'lastUpdateId', 'facts'])
            && !exists(/databases/$(database)/documents/characters/$(id)/updates/$(d.lastUpdateId));
        }
        allow create: if common(request.resource.data) && request.resource.data.revision == 1
          && recorded({}, request.resource.data.facts, request.resource.data.lastUpdateId, update(request.resource.data.lastUpdateId));
        allow update: if common(request.resource.data) && request.resource.data.revision == resource.data.revision + 1
          && recorded(resource.data.facts, request.resource.data.facts, request.resource.data.lastUpdateId, update(request.resource.data.lastUpdateId));
      }
      match /updates/{u} {
        allow read: if true;
        function saved(d, s) { return !(s in d.sections) || getAfter(/databases/$(database)/documents/characters/$(id)/state/$(s)).data.lastUpdateId == u; }
        allow create: if canEdit(id) && request.resource.data.writerUid == request.auth.uid && request.resource.data.recordedAt == request.time
          && request.resource.data.before.keys().toSet() == request.resource.data.sections.toSet()
          && request.resource.data.after.keys().toSet() == request.resource.data.sections.toSet()
          && saved(request.resource.data, 'sheet') && saved(request.resource.data, 'quests') && saved(request.resource.data, 'goals');
      }
    }`);

/** B: every fact is its own document. The history record looks up each fact it lists, up to \`limit\`. */
export const separate = (limit: number) => wrap(String.raw`
    match /characters/{id} {
      allow read: if true;
      function update(u) { return getAfter(/databases/$(database)/documents/characters/$(id)/updates/$(u)).data; }

      match /facts/{name} {
        allow read: if true;
        function check(f, old, record) {
          let section = name.split('[|]')[0];
          let key = name.split('[|]')[1];
          return factFits(section, key, f, old, f.updateId, record)
            && record.after[name] == f && record.before.get(name, null) == old;
        }
        allow create: if canEdit(id) && check(request.resource.data, null, update(request.resource.data.updateId));
        allow update: if canEdit(id) && request.resource.data.updateId != resource.data.updateId
          && check(request.resource.data, resource.data, update(request.resource.data.updateId));
      }
      match /updates/{u} {
        allow read: if true;
        function saved(name) { return getAfter(/databases/$(database)/documents/characters/$(id)/facts/$(name)).data.updateId == u; }
        function allFit(keys) {
          return keys.size() > 0 && keys.size() <= ${limit}
${Array.from({ length: limit }, (_, i) => `            && (keys.size() <= ${i} || saved(keys[${i}]))`).join('\n')};
        }
        allow create: if canEdit(id) && request.resource.data.writerUid == request.auth.uid && request.resource.data.recordedAt == request.time
          && request.resource.data.after.keys().hasAll(request.resource.data.before.keys())
          && allFit(request.resource.data.after.keys());
      }
    }`);

/**
 * C: facts stay together as in A, and each changed fact also gets its own small history record, a slip.
 * The slip's rule checks that one fact. The state rule only checks that every changed fact has a new slip.
 */
export const slips = (limit: number) => wrap(String.raw`
    match /characters/{id} {
      allow read: if true;
      function updatePath(u) { return /databases/$(database)/documents/characters/$(id)/updates/$(u); }
      function slipPath(u, name) { return /databases/$(database)/documents/characters/$(id)/updates/$(u)/changes/$(name); }
      function statePath(s) { return /databases/$(database)/documents/characters/$(id)/state/$(s); }

      match /state/{section} {
        allow read: if true;
        function slip(d, key) { return getAfter(slipPath(d.lastUpdateId, section + '|' + key)).data.after == d.facts[key]; }
        function allSlips(d, keys) {
          return keys.size() > 0 && keys.size() <= ${limit}
${Array.from({ length: limit }, (_, i) => `            && (keys.size() <= ${i} || slip(d, keys[${i}]))`).join('\n')};
        }
        function good(d, was, revision) {
          return canEdit(id) && section in ['sheet', 'quests', 'goals']
            && d.keys().hasOnly(['revision', 'lastUpdateId', 'facts', 'changed'])
            && d.revision == revision && !exists(updatePath(d.lastUpdateId))
            && d.changed is list && d.changed.toSet() == d.facts.diff(was).affectedKeys()
            && allSlips(d, d.changed);
        }
        allow create: if good(request.resource.data, {}, 1);
        allow update: if good(request.resource.data, resource.data.facts, resource.data.revision + 1);
      }
      match /updates/{u} {
        allow read: if true;
        function saved(d, s) { return !(s in d.sections) || getAfter(statePath(s)).data.lastUpdateId == u; }
        allow create: if canEdit(id) && request.resource.data.writerUid == request.auth.uid && request.resource.data.recordedAt == request.time
          && request.resource.data.sections.size() > 0 && request.resource.data.sections.hasOnly(['sheet', 'quests', 'goals'])
          && saved(request.resource.data, 'sheet') && saved(request.resource.data, 'quests') && saved(request.resource.data, 'goals');

        match /changes/{name} {
          allow read: if true;
          function good(d, section, key) {
            let old = exists(statePath(section)) ? get(statePath(section)).data.facts.get(key, null) : null;
            let state = getAfter(statePath(section)).data;
            return d.keys().hasOnly(['before', 'after']) && d.before == old
              && state.lastUpdateId == u && key in state.changed && state.facts[key] == d.after
              && factFits(section, key, d.after, old, u, getAfter(updatePath(u)).data);
          }
          allow create: if canEdit(id) && !exists(updatePath(u)) && good(request.resource.data, name.split('[|]')[0], name.split('[|]')[1]);
        }
      }
    }`);

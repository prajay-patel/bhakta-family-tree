const SHEET_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwoGZRuIQafbjYNhMdnHiANgGVhVwwfzFDJCGwT5lhk82KH3DHpiLHOh6rjhzV80Xru3g/exec';
function flattenForSheet(full) {
  // The photo is sent as its own field (saved to the curator's Drive by the
  // Apps Script), never inside raw_json — it would overflow a sheet cell.
  const { photo, ...data } = full;
  data.hasPhoto = !!(photo && photo.data);
  return {
    photo_data: photo && photo.data && photo.consent ? photo.data : '',
    photo_consent: photo && photo.consent ? '1' : '',
    submitted_at: data.submittedAt||'', first_name: data.firstName||'',
    alias: data.alias||'', middle_name: data.middleName||'',
    last_name: data.lastName||'', maiden_name: data.maidenName||'',
    gotra: data.gotra||'', gender: data.gender||'',
    relation_key: data.relationKey||'', custom_relation: data.customRelation||'',
    relation_branch: data.relationBranch||'',
    relation_generation: data.relationGeneration??'',
    anchor_first: data.anchorFirstName||'', anchor_last: data.anchorLastName||'',
    dob: data.dob||'', dob_unknown: data.dobUnknown?'1':'',
    approx_age: data.approxAge||'', birth_place: data.birthPlace||'',
    village_origin: data.villageOrigin||'', country_emigrated: data.countryEmigrated||'',
    lived_in: data.livedIn||'', current_location: data.currentLocation||'',
    name_gu: data.nameGu||'', show_as: data.showAs||'',
    dod: data.dod||'', dod_unknown: data.dodUnknown?'1':'',
    father_first: data.father?.firstName||'', father_last: data.father?.lastName||'',
    father_dob:   data.father?.dob||'',       father_village: data.father?.village||'',
    mother_first: data.mother?.firstName||'', mother_last: data.mother?.lastName||'',
    mother_maiden: data.mother?.maidenName||'', mother_dob: data.mother?.dob||'',
    mother_village: data.mother?.village||'',
    parent1_name: data.parent1?.name||'', parent1_dob: data.parent1?.dob||'',
    parent2_name: data.parent2?.name||'', parent2_dob: data.parent2?.dob||'',
    spouses_json: JSON.stringify(data.spouses||[]),
    children_json: JSON.stringify(data.children||[]),
    siblings_json: JSON.stringify(data.siblings||[]),
    through: data.through?.name||'',
    notes: data.notes||'', is_stub: data.isStub?'1':'',
    submitter_name: data.submitterName||'', submitter_email: data.submitterEmail||'',
    merge_target_node_id: data.merge_target_node_id||'',
    is_node_update: data.is_node_update?'1':'',
    raw_json: JSON.stringify(data),
  };
}
async function submitToSheets(data) {
  if (!SHEET_ENDPOINT || SHEET_ENDPOINT.includes('YOUR_APPS_SCRIPT')) {
    console.log('[DEV] Submission:', data);
    await new Promise(r => setTimeout(r, 200));
    return;
  }
  const body = new URLSearchParams();
  Object.entries(flattenForSheet(data)).forEach(([k,v]) => body.append(k,v));
  // The script answers {"status":"ok"} once the row is in the Sheet. Anything
  // else (no connection, an error page, no answer) is a failure: never tell
  // someone their entry was saved without that answer. Sending an entry again
  // is safe, because the sync takes each one only once.
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45000);
  let reply;
  try {
    const res = await fetch(SHEET_ENDPOINT, { method: 'POST', body, signal: stop.signal });
    reply = JSON.parse(await res.text());
  } catch (e) {
    throw new Error('No confirmation: ' + e.message);
  } finally { clearTimeout(timer); }
  if (!reply || reply.status !== 'ok') throw new Error('Not saved: ' + ((reply && reply.msg) || 'unknown error'));
}

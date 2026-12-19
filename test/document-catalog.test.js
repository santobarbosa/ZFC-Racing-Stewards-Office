const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {
  ADDITIONAL_DOCUMENT_EVENTS,
  ADDITIONAL_DOCUMENT_TYPES,
  ALL_DOCUMENT_TYPES,
  BASE_DOCUMENT_TYPES,
  DOCUMENT_GROUPS,
  DOCUMENT_PROCESS_MATRIX,
  EARLY_CLOSURE_REQUIREMENTS
} = require('../document-catalog');

const schema = fs.readFileSync(require.resolve('../supabase_schema.sql'), 'utf8');
const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');

test('every listed process has exactly five required documents', () => {
  assert.equal(Object.keys(DOCUMENT_PROCESS_MATRIX).length, 29);
  for (const [processCode, documents] of Object.entries(DOCUMENT_PROCESS_MATRIX)) {
    assert.equal(documents.length, 5, `${processCode} must define five documents`);
    for (const title of documents) {
      assert.ok(ALL_DOCUMENT_TYPES.some(type => type.processCode === processCode && type.title === title));
    }
  }
});

test('catalog contains distinct guided forms for the required report types', () => {
  const byTitle = title => BASE_DOCUMENT_TYPES.find(type => type[0] === title);
  assert.equal(byTitle('Sachverhaltsbericht')[4], 'facts');
  assert.equal(byTitle('Analysebericht')[4], 'analysis');
  assert.equal(byTitle('Gesprächsvermerk')[4], 'conversation');
  assert.equal(byTitle('Verbindliche Entscheidung')[4], 'decision');
  for (const title of ['Sachverhaltsbericht', 'Analysebericht', 'Gesprächsvermerk', 'Verbindliche Entscheidung']) {
    const type = ALL_DOCUMENT_TYPES.find(item => item.title === title);
    assert.ok(type.fields.length >= 8, `${title} must have its dedicated required fields`);
  }
  assert.ok(byTitle('Sachverhaltsbericht')[3].includes('Bewertung / Einordnung'));
});

test('all types have help text, fields, valid groups, and server-matching approval flags', () => {
  const approvalRule = /(entscheidung|freigabe|beschluss|unabhangig|unabhaengig|prufauftrag|pruefauftrag|freigegeben|freigegebene|abschlussfreigabe|offentliche-entscheidungsfassung|oeffentliche-entscheidungsfassung)/;
  assert.equal(ALL_DOCUMENT_TYPES.length, 186);
  for (const type of ALL_DOCUMENT_TYPES) {
    assert.ok(DOCUMENT_GROUPS.includes(type.group), `${type.key} has an unknown group`);
    assert.ok(type.description.trim(), `${type.key} has no purpose text`);
    assert.ok(type.fields.length > 0, `${type.key} has no required fields`);
    assert.equal(type.requiresApproval, approvalRule.test(type.key), `${type.key} disagrees with server approval rule`);
  }
});

test('SQL catalog contains every UI document type and the review function follows its table', () => {
  const sqlSlug = value => value.toLowerCase()
    .replace(/[äöü]/g, character => ({ä:'a',ö:'o',ü:'u'})[character])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  for (const [prefix, types] of [['general', BASE_DOCUMENT_TYPES], ['additional', ADDITIONAL_DOCUMENT_TYPES]]) {
    for (const item of types) {
      const title = Array.isArray(item) ? item[0] : item.title;
      assert.ok(schema.includes(`('${prefix}','${title}')`), `${prefix} catalog omits ${title}`);
      assert.equal(`${prefix}-${sqlSlug(title)}`, ALL_DOCUMENT_TYPES.find(type => type.title === title && type.key.startsWith(`${prefix}-`)).key);
    }
  }
  for (const type of ALL_DOCUMENT_TYPES.filter(item => item.processCode)) {
    assert.ok(schema.includes(`('${type.processCode}', array[`), `SQL process matrix omits ${type.processCode}`);
    assert.ok(schema.includes(`'${type.title}'`), `SQL process requirements omit ${type.title}`);
    assert.equal(`process-${type.processCode}-${type.requirementIndex}-${sqlSlug(type.title)}`, type.key);
  }
  assert.ok(schema.indexOf('create table if not exists public.zfc_case_documents')
    < schema.indexOf('create or replace function public.zfc_case_document_can_review'));
});

test('early closure uses its own five real-document tasks', () => {
  assert.deepEqual(EARLY_CLOSURE_REQUIREMENTS, [
    'Eingangsformular beziehungsweise Antrag',
    'Voraussetzungen- und Vollständigkeitsprüfung',
    'Sachstands- und Unterlagenvermerk',
    'Freigegebene Einstellungs-, Ablehnungs- oder Zusammenführungsentscheidung',
    'Mitteilungs- und Abschlussvermerk'
  ]);
  for (const title of EARLY_CLOSURE_REQUIREMENTS) {
    assert.ok(ALL_DOCUMENT_TYPES.some(type => type.title === title));
  }
  for (const event of ADDITIONAL_DOCUMENT_EVENTS) {
    assert.ok(ALL_DOCUMENT_TYPES.some(type => type.title === event.document), `${event.event} references a missing ${event.document} type`);
  }
});

test('Tier 3 bypasses app-state workflow restrictions for inserts and updates', () => {
  const validator = schema.slice(
    schema.indexOf('create or replace function public.zfc_validate_app_state_tier_workflow()'),
    schema.indexOf('drop trigger if exists zfc_validate_app_state_tier_workflow')
  );
  const tier3Bypass = validator.indexOf('if actor_tier >= 3 then\n\t\treturn new;\n\tend if;');
  const firstCaseValidation = validator.indexOf('for case_item in');
  const oldStateLoad = validator.indexOf("old_state := coalesce(old.state, '{}'::jsonb);");
  assert.ok(tier3Bypass >= 0, 'Tier 3 must return from the validator without process restrictions');
  assert.ok(tier3Bypass < firstCaseValidation, 'Tier 3 bypass must occur before validating any case');
  assert.ok(oldStateLoad >= 0 && oldStateLoad < tier3Bypass, 'Lower-tier case edits must compare against the previous saved state');
  assert.match(schema, /create policy zfc_app_state_authenticated_insert[\s\S]*?with check \(public\.zfc_current_tier\(\) >= 1\)/);
  assert.match(schema, /create policy zfc_app_state_authenticated_update[\s\S]*?using \(public\.zfc_current_tier\(\) >= 1\) with check \(public\.zfc_current_tier\(\) >= 1\)/);
});

test('Tier 1+ can create documents for accessible cases and store their PDFs', () => {
  const managementMigration = fs.readFileSync(require.resolve('../supabase/migrations/20261215000000_management_workflows.sql'),'utf8');
  const optionList = app.slice(
    app.indexOf('function documentOptionList('),
    app.indexOf('function pageDocumentCreate(')
  );
  assert.match(optionList, /\(currentTier\(\)>=3\|\|!type\.processCode\|\|processes\.includes\(type\.processCode\)\)/);

  const canCreate = app.slice(
    app.indexOf('function documentCanCreate('),
    app.indexOf('async function startCaseDocument(')
  );
  assert.ok(canCreate.indexOf('if(currentTier()>=3) return true;')
    < canCreate.indexOf('if(processCode&&processCode!==c.processCode)'));
  assert.equal((app.match(/c\.caseType==='steward'&&currentTier\(\)<3/g) || []).length, 0);

  const creator = app.slice(
    app.indexOf('async function startCaseDocument('),
    app.indexOf('function documentInputKey(')
  );
  assert.match(creator, /requiredFor\.push\(\{processCode:type\.processCode,index:type\.requirementIndex\}\)/);
  assert.match(creator, /type\.requirementIndex\?\{processCode:type\.processCode,index:type\.requirementIndex\}/);

  const prepareDocument = schema.slice(
    schema.indexOf('create or replace function public.zfc_prepare_case_document()'),
    schema.indexOf('drop trigger if exists zfc_prepare_case_document')
  );
  assert.match(prepareDocument, /not coalesce\(case_item->'activeProcessCodes','\[\]'::jsonb\) @> to_jsonb\(new\.process_code\)\s+and actor_tier < 3 then/);
  assert.match(prepareDocument, /not coalesce\(case_item->'activeProcessCodes','\[\]'::jsonb\) @> to_jsonb\(requirement_row->>'processCode'\)\s+and actor_tier < 3 then/);
  assert.doesNotMatch(prepareDocument, /case_item->>'caseType' = 'steward' and actor_tier < 3 then/);
  assert.match(managementMigration,/new\.document_type not like ''template-%'' and case_item->>''caseType'' = ''steward''/);
  const accessMigration=fs.readFileSync(require.resolve('../supabase/migrations/20261219000000_case_access_and_manager_signature.sql'),'utf8');
  assert.match(accessMigration,/zfc_prepare_case_document\(\)[\s\S]*?regexp_replace/);
  assert.match(accessMigration,/zfc_validate_app_state_tier_workflow\(\)[\s\S]*?old_state := coalesce\(old\.state/);
  assert.match(accessMigration,/Eine unterschriebene Akte kann nicht mehr geändert oder gelöscht werden/);
  assert.match(managementMigration,/zfc_validate_custom_template_document/);

  const pdfInsertPolicy = schema.slice(
    schema.indexOf('create policy zfc_case_document_pdf_insert'),
    schema.indexOf(';', schema.indexOf('create policy zfc_case_document_pdf_insert'))
  );
  assert.match(pdfInsertPolicy, /doc\.created_by = auth\.uid\(\)/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const appSource = fs.readFileSync(require.resolve('../app.js'), 'utf8').replace(/\ninit\(\);\s*$/, '\n');
const schema = fs.readFileSync(require.resolve('../supabase_schema.sql'), 'utf8');

function createAppContext(){
  const context=vm.createContext({
    window:{addEventListener(){}},
    document:{},
    location:{hash:'',search:'',pathname:'/',origin:'http://localhost'},
    crypto:webcrypto,
    console
  });
  vm.runInContext(appSource,context,{timeout:5000});
  return context;
}

test('parallel changes to separate case fields and history entries are merged',()=>{
  const context=createAppContext();
  const base={cases:[{id:'case-1',description:'Original',processFields:{subject:'Alt',incident:'Alt'},history:[]}]};
  const local={cases:[{id:'case-1',description:'Original',processFields:{subject:'Lokal',incident:'Alt'},history:[{id:'local-event',action:'created'}]}]};
  const remote={cases:[{id:'case-1',description:'Original',processFields:{subject:'Alt',incident:'Remote'},history:[{id:'remote-event',action:'reviewed'}]}]};
  const result=JSON.parse(JSON.stringify(vm.runInContext(`mergeState(${JSON.stringify(base)},${JSON.stringify(local)},${JSON.stringify(remote)})`,context)));
  assert.equal(result.cases[0].processFields.subject,'Lokal');
  assert.equal(result.cases[0].processFields.incident,'Remote');
  assert.deepEqual(result.cases[0].history.map(item=>item.id).sort(),['local-event','remote-event']);
});

test('Tier 2 process creation always awaits Tier 3 review and Tier 3 creation is direct',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-2',display_name:'Tier 2',access_tier:2};`,context);
  const tier2=JSON.parse(JSON.stringify(vm.runInContext(`makeProcessWorkflow('D1')`,context)));
  assert.equal(tier2.ownerTier,3);
  assert.equal(tier2.requiredApprovalTier,3);
  assert.equal(tier2.approvalStatus,'Tier-3-Prüfung ausstehend');
  vm.runInContext(`AUTH.profile={id:'tier-3',display_name:'Tier 3',access_tier:3};`,context);
  const tier3=JSON.parse(JSON.stringify(vm.runInContext(`makeProcessWorkflow('D1')`,context)));
  assert.equal(tier3.ownerTier,0);
  assert.equal(tier3.approvalStatus,'Freigegeben');
  assert.equal(tier3.history.length,1);
});

test('driver license numbers are unique four-digit random values',()=>{
  const context=createAppContext();
  vm.runInContext(`DB.drivers=[{licenseNo:'1234'},{licenseNo:'ZFC-LIC-123'}];`,context);
  const number=vm.runInContext('nextLicenseNo()',context);
  assert.match(number,/^\d{4}$/);
  assert.notEqual(number,'1234');
});

test('Process eligibility comes from the published process definition and requests require review',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-2',display_name:'Tier 2',access_tier:2};DB.processDefinitions=[
    {process_code:'PROC-1',title:'Mitarbeiterprozess',minimum_tier:1,is_published:true},
    {process_code:'PROC-3',title:'Leitungsprozess',minimum_tier:3,is_published:true}
  ];`,context);
  assert.equal(vm.runInContext(`canStartProcess('PROC-1')`,context),true);
  assert.equal(vm.runInContext(`canStartProcess('PROC-3')`,context),false);
  assert.equal(vm.runInContext(`canStartProcess('D1')`,context),false);
  assert.match(schema,/Eine Prozessanfrage darf nur einmalig durch Tier 2 an Tier 3 vorgelegt werden/);
  assert.match(schema,/Ein neuer Prozess darf erst nach der Bestätigung durch Tier 3 aktiviert werden/);
});

test('The standard process catalog is cleared and manager definitions drive the public catalog',()=>{
  const context=createAppContext();
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261216000000_database_kb_case_submissions.sql'),'utf8');
  assert.equal(vm.runInContext(`PROCESS_CATALOG.flatMap(category=>category.processes).length`,context),0);
  assert.match(migration,/delete from public\.zfc_process_definitions/);
  vm.runInContext(`AUTH.profile={id:'tier-1',access_tier:1};DB.processDefinitions=[{process_code:'HR-1',title:'HR-Antrag',purpose:'Personalvorgang',category:'admin',minimum_tier:1,is_published:true}];`,context);
  assert.equal(vm.runInContext(`canStartProcess('HR-1')`,context),true);
  assert.equal(vm.runInContext(`processCatalogCategories().flatMap(category=>category.processes)[0].title`,context),'HR-Antrag');
});

test('Tier 2 can view Tier 1 areas and Tier 3 can view every registered area',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-1',access_tier:1};`,context);
  assert.equal(vm.runInContext(`canAccessPage('dashboard')`,context),true);
  assert.equal(vm.runInContext(`canAccessPage('archive')`,context),false);
  assert.equal(vm.runInContext(`canAccessPage('finance')`,context),false);

  vm.runInContext(`AUTH.profile={id:'tier-2',access_tier:2};`,context);
  assert.equal(vm.runInContext(`canAccessPage('dashboard')`,context),true);
  assert.equal(vm.runInContext(`canAccessPage('cases')`,context),true);
  assert.equal(vm.runInContext(`canAccessPage('archive')`,context),true);
  assert.equal(vm.runInContext(`canAccessPage('finance')`,context),false);
  assert.equal(vm.runInContext(`canAccessPage('tier-office-t3')`,context),false);

  vm.runInContext(`AUTH.profile={id:'tier-3',access_tier:3};`,context);
  assert.equal(vm.runInContext(`Object.keys(PAGE_TIERS).every(canAccessPage)`,context),true);
});

test('Every tier can set a warning on an editable case with category-specific text',async()=>{
  const context=createAppContext();
  for(const tier of [1,2,3]){
    vm.runInContext(`AUTH.profile={id:'tier-${tier}',access_tier:${tier}};`,context);
    assert.equal(vm.runInContext(`canAccessPage('warningform')`,context),true);
  }
  assert.equal(vm.runInContext('WARNING_CATEGORIES.length',context),30);
  assert.equal(vm.runInContext('new Set(WARNING_TEXTS).size',context),30);
  const texts=JSON.parse(JSON.stringify(vm.runInContext('WARNING_TEXTS',context)));
  assert.match(texts[0],/Verteidigungslinie/);
  assert.match(texts[3],/Überlappung/);
  assert.match(texts[17],/Kurvenradius/);
  assert.match(texts[29],/wiederkehrendes Muster/);
  assert.doesNotMatch(texts.join(' '),/Mangel an Rennintelligenz\. Die Positionen/);

  vm.runInContext(`
    AUTH.profile={id:'tier-1-user',display_name:'Tier 1',access_tier:1};
    DB.cases=[{id:'own-process-case',stw:'STW-123456',event:'Monaco',sessionType:'Rennen',incidentLap:'Runde 4',description:'Vorfallbeschreibung',driverInvolved:'driver-1',teamInvolved:'team-1',processCode:'D1',createdById:'tier-1-user',history:[]}];
    DB.drivers=[{id:'driver-1',firstName:'Alex',lastName:'Racer'}];
    DB.teams=[{id:'team-1',name:'Test Team'}];
    DB.caseActivityLog=[];
    let warningRoute=null, warningAccessMessage='';
    go=(page,id)=>{warningRoute={page,id};};
    showAccessNotice=message=>{warningAccessMessage=message;};
    addCaseActivity=()=>{};
    persist.cases=async()=>true;
    caseProcessRequestBanner=()=>'';caseSubmissionPanel=()=>'';processWorkflowPanel=()=>'';caseDocumentsPanel=()=>''
    document.getElementById=id=>({
      w_driver:{value:'Alex Racer'},w_team:{value:'Test Team'},w_date:{value:'2026-12-20'},
      w_category:{value:'3'},w_text:{value:'Bitte die sichere Überlappung abwarten.'},
      w_steward:{value:'Steward A'},w_note:{value:''}
    }[id]||null);
  `,context);
  const form=vm.runInContext(`pageWarningForm('own-process-case')`,context);
  assert.match(form,/Alle Tier-Stufen/);
  assert.match(form,/Angriff ohne ausreichende Überlappung/);
  const caseForm=vm.runInContext(`pageCaseForm(DB.cases[0])`,context);
  assert.match(caseForm,/Verwarnung setzen/);
  for(const tier of [1,2,3]){
    vm.runInContext(`AUTH.profile={id:'tier-${tier}-user',display_name:'Tier ${tier}',access_tier:${tier}};`,context);
    await vm.runInContext(`saveWarning('own-process-case')`,context);
  }
  const saved=JSON.parse(JSON.stringify(vm.runInContext(`DB.cases[0].warningDocuments`,context)));
  assert.equal(saved.length,3);
  assert.deepEqual(saved.map(warning=>warning.createdByTier),[1,2,3]);
  assert.deepEqual(saved.map(warning=>warning.createdById),['tier-1-user','tier-2-user','tier-3-user']);
  assert.ok(saved.every(warning=>warning.category==='Angriff ohne ausreichende Überlappung'&&warning.caseId==='own-process-case'));
  assert.equal(JSON.parse(JSON.stringify(vm.runInContext('warningRoute',context))).page,'caseform');
  assert.equal(vm.runInContext('warningAccessMessage',context),'');
});

test('Signed and archived cases stay locked against warning changes',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'tier-1-user',access_tier:1};
    DB.cases=[
      {id:'signed-case',stw:'STW-1',history:[],warningDocuments:[]},
      {id:'archived-case',stw:'STW-2',status:'Archiviert',history:[],warningDocuments:[]},
      {id:'pending-case',stw:'STW-3',history:[],warningDocuments:[]},
      {id:'returned-case',stw:'STW-4',history:[],warningDocuments:[]}
    ];
    DB.caseSubmissions=[
      {case_id:'signed-case',status:'signed'},
      {case_id:'pending-case',status:'awaiting_review'},
      {case_id:'returned-case',status:'returned',assigned_to:'tier-1-user'}
    ];
    let warningAccessMessage='';
    showAccessNotice=message=>{warningAccessMessage=message;};
  `,context);
  assert.equal(vm.runInContext(`caseCanAddWarning(DB.cases[0])`,context),false);
  assert.equal(vm.runInContext(`caseCanAddWarning(DB.cases[1])`,context),false);
  assert.equal(vm.runInContext(`caseCanAddWarning(DB.cases[2])`,context),false);
  assert.equal(vm.runInContext(`caseCanAddWarning(DB.cases[3])`,context),true);
  assert.match(vm.runInContext(`pageWarningForm('signed-case')`,context),/nicht mehr geändert/);
  await vm.runInContext(`saveWarning('signed-case')`,context);
  assert.match(vm.runInContext('warningAccessMessage',context),/Prüfablauf gesperrt/);
  assert.equal(vm.runInContext('DB.cases[0].warningDocuments.length',context),0);
});

test('A workflow rejection while saving a warning is reported and rolled back',async()=>{
  const context=createAppContext();
  context.console={...console,error(){}};
  vm.runInContext(`
    window.localStorage={setItem(){}};
    window.alert=()=>{};
    AUTH.profile={id:'tier-1-user',access_tier:1};
    DB.cases=[{id:'case-1',warningDocuments:[],history:[]}];
    DB.caseActivityLog=[];
    SUPABASE.client={};SUPABASE.lastSyncError=null;
    let warningAccessMessage='';
    showAccessNotice=message=>{warningAccessMessage=message;};
    document.getElementById=id=>({
      w_driver:{value:'Alex Racer'},w_team:{value:'Team'},w_date:{value:'2026-12-20'},
      w_category:{value:'0'},w_text:{value:'Individuell formulierter Verwarnungstext.'},
      w_steward:{value:'Steward'},w_note:{value:''}
    }[id]||null);
    persist.cases=async()=>{SUPABASE.lastSyncError=new Error('Workflow-Prüfung abgelehnt');};
  `,context);
  await vm.runInContext(`saveWarning('case-1')`,context);
  assert.equal(vm.runInContext('DB.cases[0].warningDocuments.length',context),0);
  assert.equal(vm.runInContext('DB.cases[0].history.length',context),0);
  assert.equal(vm.runInContext('DB.caseActivityLog.length',context),0);
  assert.match(vm.runInContext('warningAccessMessage',context),/Workflow-Prüfung abgelehnt/);
});

test('Tier 3 HR profile includes staff lifecycle, checklists, training, and review workflows',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'reviewer',access_tier:3};HR.loaded=true;HR.profiles=[{id:'employee-1',display_name:'Racing Steward',email:'staff@example.test',position:'Steward',access_tier:1,created_at:'2026-01-01'}];HR.staffRecords=[];HR.reviews=[];HR.training=[];HR.activity=[];`,context);
  const page=vm.runInContext(`pageHR('employee-1')`,context);
  for(const section of ['Staff-Stammdaten','Onboarding-Checkliste','Schulungen &amp; Nachweise','Check-in / Gespräch dokumentieren','Offboarding']) {
    assert.ok(page.includes(section),`HR page should expose ${section}`);
  }
  assert.match(page,/id="hr_employment_status"/);
  assert.match(page,/saveHRStaffRecord/);
  assert.match(page,/saveHRTraining/);
  assert.match(page,/saveHRReview/);
});

test('HR data schema is tier-3-only and supports realtime synchronization',()=>{
  for(const table of ['zfc_hr_staff_records','zfc_hr_reviews','zfc_hr_training']) {
    assert.match(schema,new RegExp(`alter table public\\.${table} enable row level security`));
    assert.match(schema,new RegExp(`create policy ${table}_tier3_all[\\s\\S]*?public\\.zfc_current_tier\\(\\) >= 3`));
    assert.match(schema,new RegExp(`tablename='${table}'`));
  }
  assert.match(schema,/create or replace function public\.zfc_hr_activity_summary\(\)[\s\S]*?if public\.zfc_current_tier\(\) < 3 then/);
  assert.match(schema,/create trigger zfc_stamp_hr_review/);
});

test('Driver classification has been removed from application code and navigation',()=>{
  const index=fs.readFileSync(require.resolve('../index.html'),'utf8');
  const styles=fs.readFileSync(require.resolve('../styles.css'),'utf8');
  assert.doesNotMatch(appSource,/function pageDriverClassification|Driver Classification|Klassifizierung/i);
  assert.match(appSource,/function normalizeRoute\(page,id\)[\s\S]*?page==='driver-classification'[\s\S]*?return \{page:'dashboard',id:null\}/);
  assert.doesNotMatch(appSource,/label:\s*['"][^'"]*classification/i);
  assert.doesNotMatch(index,/classification|driver-classification/i);
  assert.doesNotMatch(styles,/classification|driver-classification/i);
  assert.doesNotMatch(schema,/classification|driver-classification/i);
  const retirementMigration=fs.readFileSync(require.resolve('../supabase/migrations/20261109030000_disable_driver_classification.sql'),'utf8');
  assert.match(retirementMigration,/revoke all on public\.zfc_driver_classifications/);
  assert.match(retirementMigration,/preserving its historical data/);
});

test('Removed driver classification URL redirects to dashboard without changing driver data',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-3',access_tier:3};render=()=>{};window.scrollTo=()=>{};DB.drivers=[{id:'driver-1',firstName:'Test',lastName:'Driver'}];go('driver-classification');`,context);
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('ROUTE',context))),{page:'dashboard',id:null});
  assert.equal(vm.runInContext('location.hash',context),'#dashboard');
  assert.equal(vm.runInContext('DB.drivers.length',context),1);
});

test('Authenticated account badge exposes the top-right sign-out action',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'user-1',display_name:'Steward',position:'Race Director',access_tier:3};const badgeElement={innerHTML:''};document.getElementById=()=>badgeElement;renderAccountBadge();`,context);
  const badge=vm.runInContext(`badgeElement.innerHTML`,context);
  assert.match(badge,/class="btn account-session-action"/);
  assert.match(badge,/onclick="logout\(\)">Abmelden/);
});

test('Case financial assessments are isolated and restricted to Tier 2 and Tier 3',()=>{
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261109000000_driver_classification_and_case_financial_assessments.sql'),'utf8');
  assert.match(schema,/create table if not exists public\.zfc_case_financial_assessments/);
  assert.match(schema,/create policy zfc_case_financial_assessments_tier2_all[\s\S]*?public\.zfc_current_tier\(\) >= 2/);
  assert.match(schema,/grant select, insert, update on public\.zfc_case_financial_assessments to authenticated/);
  assert.match(migration,/create table if not exists public\.zfc_case_financial_assessments/);

  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-1',access_tier:1};let accessMessage='';showAccessNotice=message=>{accessMessage=message;};`,context);
  vm.runInContext(`saveCaseFinancialAssessment('case-1')`,context);
  assert.match(vm.runInContext('accessMessage',context),/nur von Tier 2 und Tier 3/);
});

test('Archive submission remains editable until a Tier-3 Manager signs and finalizes',async()=>{
  const context=createAppContext();
  const caseData={id:'case-archive-1',stw:'STW-1',event:'GP Test',category:'Kontakt',status:'Entschieden',archiveWorkflow:{status:'submitted',history:[]}};
  const signedSubmission={id:'submission-1',case_id:caseData.id,route:'signature',status:'signed',history:[]};
  vm.runInContext(`DB.cases=[${JSON.stringify(caseData)}];DB.caseSubmissions=[${JSON.stringify(signedSubmission)}];DB.caseActivityLog=[];DB.deletedCaseLog=[];AUTH.profile={id:'tier-2',display_name:'Tier 2',access_tier:2};`,context);
  const archiveHtml=vm.runInContext('pageArchive()',context);
  assert.match(archiveHtml,/STW-1/);
  assert.match(archiveHtml,/Zur Archivierung eingereicht/);

  vm.runInContext(`const table={};document.getElementById=id=>id==='saveToast'||id==='saveToastMessage'?null:table[id]||(table[id]={value:'',innerHTML:''});renderCaseTable();`,context);
  assert.match(vm.runInContext(`document.getElementById('caseTableWrap').innerHTML`,context),/Keine Akten gefunden/);

  const tier2Panel=vm.runInContext(`archiveActionPanel(DB.cases[0])`,context);
  assert.match(tier2Panel,/Tier-3-Manager/);
  assert.doesNotMatch(tier2Panel,/Endgültig archivieren/);
  vm.runInContext(`window.prompt=()=> 'Abschluss geprüft';let accessMessage='';showAccessNotice=message=>{accessMessage=message;};persistCaseMutation=async()=>true;addCaseActivity=()=>{};go=()=>{};`,context);
  await vm.runInContext(`finalizeCaseArchive('case-archive-1')`,context);
  assert.match(vm.runInContext('accessMessage',context),/Tier-3-Manager/);

  vm.runInContext(`AUTH.profile={id:'tier-3',display_name:'Tier 3',access_tier:3,access_role:'staff'};`,context);
  assert.doesNotMatch(vm.runInContext(`archiveActionPanel(DB.cases[0])`,context),/Endgültig archivieren/);
  await vm.runInContext(`finalizeCaseArchive('case-archive-1')`,context);
  assert.match(vm.runInContext('accessMessage',context),/Tier-3-Manager/);

  vm.runInContext(`AUTH.profile={id:'manager',display_name:'Tier 3 Manager',access_tier:3,access_role:'tier3_manager'};`,context);
  assert.match(vm.runInContext(`archiveActionPanel(DB.cases[0])`,context),/Endgültig archivieren/);
  const signedArchiveView=vm.runInContext(`pageCaseForm(DB.cases[0])`,context);
  assert.match(signedArchiveView,/Unterschrieben/);
  assert.doesNotMatch(signedArchiveView,/id="f_event"/);
  await vm.runInContext(`finalizeCaseArchive('case-archive-1')`,context);
  assert.equal(vm.runInContext(`DB.cases[0].archiveWorkflow.status`,context),'archived');
  assert.equal(vm.runInContext(`DB.cases[0].archiveWorkflow.archivedByTier`,context),3);
  assert.match(vm.runInContext(`archiveActionPanel(DB.cases[0])`,context),/Akte endgültig löschen/);
  vm.runInContext(`AUTH.profile={id:'tier-2',display_name:'Tier 2',access_tier:2};`,context);
  assert.doesNotMatch(vm.runInContext(`archiveActionPanel(DB.cases[0])`,context),/onclick="deleteCase/);
  assert.match(vm.runInContext(`pageCaseForm(DB.cases[0])`,context),/Archivabschluss · Tier-3-Manager/);

  const caseForm=vm.runInContext(`pageCaseForm({id:'active',status:'Offen',history:[]})`,context);
  assert.match(caseForm,/Akte schliessen &amp; zum Archiv einsenden/);
  const submittedForm=vm.runInContext(`pageCaseForm(${JSON.stringify({...caseData,id:'case-archive-pending',archiveWorkflow:{status:'submitted',history:[]}})})`,context);
  assert.match(submittedForm,/Akte bearbeiten/);
  assert.match(submittedForm,/Akte speichern &amp; zur Unterschrift einsenden/);
  assert.doesNotMatch(submittedForm,/Akteninhalt<\/h2><span>Schreibgeschützt/);
  const archiveMigration=fs.readFileSync(require.resolve('../supabase/migrations/20261109020000_direct_case_archive_tier3.sql'),'utf8');
  assert.match(archiveMigration,/Eine Akte kann nur einmalig durch Tier 2 oder Tier 3 eingereicht werden/);
  assert.match(archiveMigration,/Die endgültige Archivierung ist ausschließlich Tier 3 vorbehalten/);
  assert.match(archiveMigration,/archivierte Akten darf nur Tier 3 endgültig löschen/);
  const signatureMigration=fs.readFileSync(require.resolve('../supabase/migrations/20261219010000_case_editing_until_manager_signature.sql'),'utf8');
  assert.match(signatureMigration,/zfc_case_has_signed_submission/);
  assert.match(signatureMigration,/archiveWorkflow.*status.*'archived'/);
  const archiveHotfix=fs.readFileSync(require.resolve('../supabase/migrations/20261219020000_case_archive_trigger_hotfix.sql'),'utf8');
  assert.match(archiveHotfix,/create or replace function public\.zfc_validate_case_archive_workflow/);
  assert.match(archiveHotfix,/actor\.access_role='tier3_manager'/);
  assert.doesNotMatch(archiveHotfix,/Eingereichte Akten sind bis zum endgültigen Abschluss durch Tier 3 gesperrt/);
  assert.match(schema,/zfc_reject_retired_a1_process/);
  assert.match(schema,/Endgültig archivierte Akten sind unveränderlich/);
  assert.doesNotMatch(schema,/Eingereichte Akten sind bis zum endgültigen Abschluss durch Tier 3 gesperrt/);
});

test('Tier-3 document and case deletion RPCs exist in the schema and upgrade migration',()=>{
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261109040000_case_document_deletion_rpc.sql'),'utf8');
  for(const sql of [schema,migration]){
    assert.match(sql,/create or replace function public\.zfc_delete_case_documents\(p_case_id text default null, p_document_id uuid default null\)/);
    assert.match(sql,/public\.zfc_current_tier\(\) < 3/);
    assert.match(sql,/delete from public\.zfc_case_document_events doc_event[\s\S]*?delete from public\.zfc_case_documents doc/);
    assert.match(sql,/grant execute on function public\.zfc_delete_case_documents\(text, uuid\) to authenticated/);
    assert.match(sql,/create or replace function public\.zfc_delete_case\(p_case_id text\)[\s\S]*?deletedCaseLog[\s\S]*?grant execute on function public\.zfc_delete_case\(text\) to authenticated/);
  }
  const deleteCaseSource=appSource.slice(appSource.indexOf('async function deleteCase('),appSource.indexOf('\nfunction addCaseActivity',appSource.indexOf('async function deleteCase(')));
  assert.match(deleteCaseSource,/rpc\('zfc_delete_case'/);
  assert.doesNotMatch(deleteCaseSource,/persist\.cases\(\)|persist\.deletedCaseLog\(\)/);
});

test('Archive submission refreshes the server status and does not resubmit an already submitted case',async()=>{
  const context=createAppContext();
  const submitted={id:'case-archive-2',description:'Committed case',archiveWorkflow:{status:'submitted',history:[]}};
  vm.runInContext(`
    window.localStorage={setItem(){}};
    AUTH.profile={id:'tier-2',access_tier:2};
    DB.cases=[{id:'case-archive-2',description:'Stale local case'}];
    let archiveRoute=null;
    go=(page,id)=>{archiveRoute={page,id};};
    SUPABASE.client={
      from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{state:{cases:${JSON.stringify([submitted])}}},error:null})})})})
    };
  `,context);
  await vm.runInContext(`closeCaseAndSendToArchive('case-archive-2')`,context);
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('archiveRoute',context))),{page:'archive',id:'case-archive-2'});
  assert.equal(vm.runInContext('DB.cases[0].archiveWorkflow.status',context),'submitted');
});

test('Submitted archive cases remain editable while archived cases stay protected',()=>{
  const context=createAppContext();
  const remote={cases:[
    {id:'case-submitted',description:'Committed details',archiveWorkflow:{status:'submitted',history:[]}},
    {id:'case-archived',description:'Final details',archiveWorkflow:{status:'archived',history:[]}}
  ]};
  const proposed={cases:[
    {id:'case-submitted',description:'Edited details',archiveWorkflow:{status:'submitted',history:[]}},
    {id:'case-archived',description:'Attempted change',archiveWorkflow:{status:'archived',history:[]}}
  ]};
  const result=JSON.parse(JSON.stringify(vm.runInContext(
    `protectArchivedCases(${JSON.stringify(proposed)},${JSON.stringify(remote)})`,context
  )));
  assert.equal(result.cases[0].description,'Edited details');
  assert.equal(result.cases[1].description,'Final details');
});

test('Jarves expands short keywords into grounded long drafts with document and style options',()=>{
  const context=createAppContext();
  const draft={
    event:'Monaco GP',sessionType:'Rennen',incidentLap:'Runde 12',category:'Kollision',
    driverInvolved:'driver-a',driverAffected:'driver-b',evidenceLink:'Replay 00:31',
    regulationBreach:'Verursachen von Kollisionen'
  };
  vm.runInContext(`DB.drivers=[{id:'driver-a',firstName:'Alex',lastName:'Racer'},{id:'driver-b',firstName:'Sam',lastName:'Pilot'}];`,context);
  const detailed=vm.runInContext(`jarvesProfessionalText('T4 · Kontakt · Gegner neben Strecke · Position behalten',${JSON.stringify(draft)},'detailed')`,context);
  const formal=vm.runInContext(`jarvesProfessionalText('T4 · Kontakt',${JSON.stringify(draft)},'formal')`,context);
  const concise=vm.runInContext(`jarvesProfessionalText('T4 · Kontakt',${JSON.stringify(draft)},'concise')`,context);
  assert.match(detailed,/Monaco GP/);
  assert.match(detailed,/Runde 12/);
  assert.match(detailed,/Alex Racer und Sam Pilot/);
  assert.match(detailed,/Kurve 4/);
  assert.match(detailed,/Kontakt/);
  assert.match(detailed,/Replay 00:31/);
  assert.match(detailed,/NOCH ZU ERGÄNZEN/);
  assert.ok(detailed.length>=1800,`comprehensive draft should be substantial; got ${detailed.length} characters`);
  assert.match(formal,/AKTENNOTIZ/);
  assert.match(formal,/SACHVERHALTSBERICHT/);
  assert.match(formal,/Als Eingangsschilderung/);
  assert.doesNotMatch(concise,/NOCH ZU ERGÄNZEN/);
  const hearing=vm.runInContext(`jarvesProfessionalText('T4 · Kontakt',${JSON.stringify({...draft,hearingHeld:true})},{documentType:'hearing',length:'standard',style:'plain'})`,context);
  const evidence=vm.runInContext(`jarvesProfessionalText('T4 · Kontakt',${JSON.stringify(draft)},{documentType:'evidence',length:'standard'})`,context);
  const handover=vm.runInContext(`jarvesProfessionalText('T4 · Kontakt',${JSON.stringify(draft)},{documentType:'handover',length:'standard'})`,context);
  assert.match(hearing,/GESPRÄCHSVERMERK/);
  assert.match(hearing,/Anhörung als durchgeführt/);
  assert.match(hearing,/Gemeldet wurde:/);
  assert.match(evidence,/BEWEISMITTELVERMERK/);
  assert.match(handover,/ÜBERGABEAUFTRAG/);
  assert.match(appSource,/setTimeout\(\(\)=>setBootStep\(1,[\s\S]*?\),1650\)/);
  assert.match(appSource,/setTimeout\(\(\)=>setBootStep\(2,[\s\S]*?\),3300\)/);
  assert.match(appSource,/},5000\)/);
  assert.match(appSource,/function jarvesUseDraft\(\)/);
  for(const optionId of ['jarves_document_type','jarves_length','jarves_style','jarves_perspective']) {
    assert.match(appSource,new RegExp(`id="${optionId}"`));
  }
});

test('Tier 1 and 2 can request published Tier 3 processes for an accessible case',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-1-user',display_name:'Alex',access_tier:1};DB.processDefinitions=[{id:'p-hr',process_code:'HR-01',title:'HR-Verfahren',purpose:'Personalprozess',category:'admin',minimum_tier:3,is_published:true}];DB.caseProcessRequests=[{id:'r-1',case_id:'case-1',process_code:'HR-01',process_title:'HR-Verfahren',requested_by_name:'Alex',requested_tier:1,status:'Tier-3-Prüfung ausstehend',created_at:'2026-12-15T10:00:00Z'}];`,context);
  assert.equal(vm.runInContext(`canAccessPage('case-processes')`,context),true);
  assert.equal(vm.runInContext(`canStartProcess('HR-01')`,context),false);
  const categories=JSON.parse(JSON.stringify(vm.runInContext('processCatalogCategories()',context)));
  assert.ok(categories.flatMap(category=>category.processes).some(process=>process.code==='HR-01'));
  const banner=vm.runInContext(`caseProcessRequestBanner({id:'case-1'})`,context);
  assert.match(banner,/case-process-request-banner/);
  assert.match(banner,/HR-Verfahren/);
  assert.match(banner,/Alex/);
});

test('Tier 3 manager metadata and custom form access are enforced by Supabase policies',()=>{
  const context=createAppContext();
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261215000000_management_workflows.sql'),'utf8');
  vm.runInContext(`AUTH.profile={id:'staff',access_tier:1};`,context);
  assert.equal(vm.runInContext(`canAccessPage('process-management')`,context),false);
  assert.equal(vm.runInContext(`canAccessPage('document-templates')`,context),false);
  vm.runInContext(`AUTH.profile={id:'manager',access_tier:3,access_role:'tier3_manager'};`,context);
  assert.equal(vm.runInContext(`canAccessPage('process-management')`,context),true);
  assert.equal(vm.runInContext(`canAccessPage('document-templates')`,context),true);
  assert.match(migration,/access_role in \('staff', 'tier3_manager'\)/);
  assert.match(migration,/create policy zfc_process_definitions_tier3_insert/);
  assert.match(migration,/create policy zfc_document_templates_tier3_insert/);
  assert.match(migration,/create policy zfc_case_process_requests_submit/);
  assert.match(migration,/create policy zfc_case_process_requests_review/);
  assert.match(migration,/doc\.document_type='template-'\|\|zfc_document_templates\.id::text/);
});

test('Unpublished form templates stay available to open existing documents only',()=>{
  const context=createAppContext();
  vm.runInContext(`ALL_DOCUMENT_TYPES=[];`,context);
  vm.runInContext(`DB.documentTemplates=[{id:'template-1',title:'Historisches Formular',description:'Vorlage',fields:['Eintrag'],available_tiers:[1],is_published:false}];DB.caseDocuments=[];syncDocumentTemplateTypes();`,context);
  assert.equal(vm.runInContext(`documentTypeByKey('template-template-1')`,context),undefined);
  vm.runInContext(`DB.caseDocuments=[{documentType:'template-template-1'}];syncDocumentTemplateTypes();`,context);
  const type=JSON.parse(JSON.stringify(vm.runInContext(`documentTypeByKey('template-template-1')`,context)));
  assert.equal(type.isPublished,false);
  assert.deepEqual(type.fields,['Eintrag']);
  const appSource=fs.readFileSync(require.resolve('../app.js'),'utf8');
  const options=appSource.slice(appSource.indexOf('function documentOptionList('),appSource.indexOf('function pageDocumentCreate('));
  assert.ok(options.includes('(!type.managedTemplate||type.isPublished)'));
});

test('Database KB combines published policies, process descriptions, and forms for keyword search',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'staff',access_tier:1};DB.databaseKBEntries=[{id:'rule-1',title:'Personalrichtlinie',category:'Richtlinie',summary:'HR Ablauf',content:'Antrag prüfen',keywords:['urlaub'],is_published:true}];DB.processDefinitions=[{id:'p-1',process_code:'HR-1',title:'Urlaubsprozess',purpose:'Abwesenheit beantragen',summary:'Freigabe dokumentieren',keywords:['urlaub'],publish_to_kb:true,is_published:false}];DB.documentTemplates=[{id:'d-1',title:'Urlaubsformular',description:'Antrag',fields:['Zeitraum'],keywords:['urlaub'],publish_to_kb:true}];`,context);
  const items=JSON.parse(JSON.stringify(vm.runInContext('databaseKBItems()',context)));
  assert.equal(items.length,3);
  assert.ok(items.every(item=>item.keywords.includes('urlaub')));
  const page=vm.runInContext('pageDatabaseKB()',context);
  assert.match(page,/Personalrichtlinie/);
  assert.match(page,/Urlaubsprozess/);
  assert.match(page,/Urlaubsformular/);
});

test('Case review handoff exposes review and signature routes and gates the complete case PDF',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'staff-1',display_name:'Mitarbeiter',access_tier:1};DB.caseSubmissions=[];`,context);
  const panel=vm.runInContext(`caseSubmissionPanel({id:'case-1'})`,context);
  assert.match(panel,/Akte speichern &amp; zur Prüfung einsenden/);
  assert.match(panel,/Akte speichern &amp; zur Unterschrift einsenden/);
  vm.runInContext(`AUTH.profile={id:'manager-1',display_name:'Max Manager',access_tier:3,access_role:'tier3_manager'};`,context);
  assert.match(vm.runInContext(`caseSubmissionPanel({id:'case-1'})`,context),/Akte speichern &amp; direkt unterschreiben/);
  vm.runInContext(`DB.caseSubmissions=[{id:'submission-1',case_id:'case-1',route:'signature',status:'awaiting_signature',created_at:'2026-12-15T10:00:00Z'}];`,context);
  assert.equal(vm.runInContext(`caseBundleAllowed({id:'case-1',status:'Entschieden'})`,context),false);
  vm.runInContext(`DB.caseSubmissions[0].status='signed';`,context);
  assert.equal(vm.runInContext(`caseBundleAllowed({id:'case-1',status:'Offen'})`,context),true);
  const signedPanel=vm.runInContext(`caseSubmissionPanel({id:'case-1'})`,context);
  assert.match(signedPanel,/Unterschrieben/);
  assert.doesNotMatch(signedPanel,/Zur Unterschrift einsenden/);
});

test('Tier 3 Application Center offers assignment, return, approval, and manager-only signature actions',async()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'manager',display_name:'Manager',access_tier:3,access_role:'tier3_manager'};CASE_REVIEW.profilesLoaded=true;DB.caseReviewProfiles=[{id:'staff-1',display_name:'Mitarbeiter',email:'staff@example.test',access_tier:1}];DB.cases=[{id:'case-1',stw:'STW-1',event:'GP Test',description:'Case summary'}];DB.caseSubmissions=[{id:'sub-1',case_id:'case-1',route:'signature',status:'awaiting_signature',requested_by:'staff-1',requested_by_name:'Mitarbeiter',created_at:'2026-12-15T10:00:00Z',history:[]}];`,context);
  const page=vm.runInContext('pageCaseReviewCenter()',context);
  for(const action of ['Akte öffnen / bearbeiten','Übernehmen','An Einreicher zurückgeben','Weiterleiten','Unterschrift dokumentieren']) assert.ok(page.includes(action));
  assert.match(page,/Mitarbeiter · Tier 1/);
  vm.runInContext(`AUTH.profile={id:'tier3',display_name:'Tier 3',access_tier:3,access_role:'staff'};`,context);
  assert.doesNotMatch(vm.runInContext('pageCaseReviewCenter()',context),/Unterschrift dokumentieren/);
  assert.match(vm.runInContext('pageCaseReviewCenter()',context),/Finale Unterschrift nur durch Tier 3 Manager/);
  vm.runInContext(`SUPABASE.client={};document.getElementById=()=>null;window.alert=message=>{lastAccessNotice=message};window.prompt=()=>{throw new Error('Signature action must be blocked before prompting')};`,context);
  await vm.runInContext(`actOnCaseSubmission('sub-1','sign')`,context);
  assert.match(vm.runInContext('lastAccessNotice',context),/ausschließlich Tier-3-Managern/);
  vm.runInContext(`AUTH.profile={id:'manager',display_name:'Manager',access_tier:3,access_role:'tier3_manager'};DB.caseSubmissions[0].status='signed';DB.caseSubmissions[0].history=[{actorName:'Manager',ts:'2026-12-15T12:00:00Z'}];`,context);
  assert.match(vm.runInContext('pageCaseReviewCenter()',context),/Abgeschlossene Unterschriften[\s\S]*Unterschrieben von Manager/);
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261219000000_case_access_and_manager_signature.sql'),'utf8');
  assert.match(migration,/actor\.access_role='tier3_manager'/);
});

test('A complete case PDF remains unavailable until approval',()=>{
  const context=createAppContext();
  assert.equal(vm.runInContext(`caseBundleAllowed({id:'p',processCode:'D9',processWorkflow:{approvalStatus:'Tier-3-Prüfung ausstehend'}})`,context),false);
  assert.equal(vm.runInContext(`caseBundleAllowed({id:'p',processCode:'D9',processWorkflow:{approvalStatus:'Freigegeben'}})`,context),true);
  assert.equal(vm.runInContext(`caseBundleAllowed({id:'legacy',status:'Offen'})`,context),false);
  assert.equal(vm.runInContext(`caseBundleAllowed({id:'legacy',status:'Entschieden'})`,context),true);
});

test('A completed case exposes review and signature handoff after its dossier content',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'tier-1',access_tier:1};
    DB.cases=[{id:'case-complete',stw:'STW-123456',status:'Offen',event:'Monaco',description:'Vorfall',history:[],warningDocuments:[{id:'warning-1',category:'Kollision'}]}];
    DB.caseSubmissions=[];
    caseDocumentsPanel=()=>'';caseProcessRequestBanner=()=>'';
    let handoffCalls=[];
    saveCase=async(...args)=>{handoffCalls.push(['save',...args]);return 'case-complete';};
    submitCaseForReview=async(...args)=>handoffCalls.push(['submit',...args]);
    ROUTE={page:'caseform',id:'case-complete'};
  `,context);
  assert.equal(vm.runInContext(`canAccessPage('caseform')`,context),true);
  assert.equal(vm.runInContext(`documentCanCreate({id:'case-1',caseType:'steward'},'',null)`,context),true);
  const form=vm.runInContext(`pageCaseForm(DB.cases[0])`,context);
  const warningPosition=form.indexOf('Verwarnungen in dieser Akte');
  const submissionPosition=form.indexOf('Aktenübergabe');
  assert.ok(warningPosition>=0&&submissionPosition>warningPosition,'submission actions should follow the warning list');
  assert.match(form,/Akte speichern &amp; zur Prüfung einsenden/);
  assert.match(form,/Akte speichern &amp; zur Unterschrift einsenden/);
  await vm.runInContext(`saveCaseAndSubmit('signature')`,context);
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('handoffCalls',context))),[
    ['save','case-complete',false],['submit','case-complete','signature']
  ]);
  const newForm=vm.runInContext('pageCaseForm(null)',context);
  assert.match(newForm,/Speichere zuerst die Grunddaten/);
  assert.doesNotMatch(newForm,/Speichern &amp; zur Unterschrift einsenden/);
});

test('Review and signature submissions enter the Application Center with the expected status',async()=>{
  for(const [route,status,label] of [
    ['review','awaiting_review','Zur Prüfung eingereicht'],
    ['signature','awaiting_signature','Zur Unterschrift eingereicht']
  ]){
    const context=createAppContext();
    vm.runInContext(`
      AUTH.profile={id:'tier-1-user',display_name:'Tier 1',access_tier:1};
      DB.cases=[{id:'case-1',stw:'STW-123456',event:'Monaco',description:'Vollständiger Vorgang',createdById:'tier-1-user'}];
      DB.caseSubmissions=[];
      let insertedSubmission=null;
      window.prompt=()=> 'Akte vollständig geprüft.';
      render=()=>{};
      showAccessNotice=message=>{lastSubmissionNotice=message;};
      const submissionQuery={
        select(){return this;},eq(){return this;},order(){return this;},limit(){return this;},
        maybeSingle:async()=>({data:null,error:null}),
        insert(payload){insertedSubmission=payload;return {select(){return {single:async()=>({data:{id:'submission-1',...payload},error:null})};}};}
      };
      SUPABASE.client={from:table=>{if(table!=='zfc_case_submissions') throw new Error('Unexpected table '+table);return submissionQuery;}};
    `,context);
    await vm.runInContext(`submitCaseForReview('case-1','${route}')`,context);
    const submission=JSON.parse(JSON.stringify(vm.runInContext('DB.caseSubmissions[0]',context)));
    assert.equal(submission.route,route);
    assert.equal(submission.status,status);
    assert.equal(submission.history[0].reason,'Akte vollständig geprüft.');
    vm.runInContext(`AUTH.profile={id:'tier-3-reviewer',access_tier:3};CASE_REVIEW.profilesLoaded=true;DB.caseReviewProfiles=[];`,context);
    const center=vm.runInContext('pageCaseReviewCenter()',context);
    assert.match(center,new RegExp(label));
    assert.match(center,/STW-123456/);
  }
});

test('A Tier-3 Manager can submit and sign a case directly with the profile name',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'manager-1',display_name:'Max Manager',access_tier:3,access_role:'tier3_manager'};
    DB.cases=[{id:'case-direct-sign',stw:'STW-DIRECT',event:'GP Test',description:'Vollständig geprüft',createdById:'manager-1'}];
    DB.caseSubmissions=[];
    window.prompt=()=> 'Mit direkter Unterschrift eingereicht.';
    render=()=>{};
    showAccessNotice=message=>{lastSubmissionNotice=message;};
    const submissionQuery={
      select(){return this;},eq(){return this;},order(){return this;},limit(){return this;},
      maybeSingle:async()=>({data:null,error:null}),
      insert(payload){return {select(){return {single:async()=>({data:{id:'submission-direct',...payload},error:null})};}};}
    };
    SUPABASE.client={from:table=>{if(table!=='zfc_case_submissions') throw new Error('Unexpected table '+table);return submissionQuery;}};
  `,context);
  await vm.runInContext(`submitCaseForReview('case-direct-sign','signature')`,context);
  const submission=JSON.parse(JSON.stringify(vm.runInContext('DB.caseSubmissions[0]',context)));
  assert.equal(submission.status,'signed');
  assert.equal(submission.route,'signature');
  assert.equal(submission.history.at(-1).action,'submitted_and_signed');
  assert.equal(submission.history.at(-1).actorName,'Max Manager');
  assert.match(vm.runInContext('lastSubmissionNotice',context),/mit meiner Unterschrift/i);
  assert.match(vm.runInContext(`caseSubmissionPanel(DB.cases[0])`,context),/Digitale Unterschrift:[\s\S]*Max Manager/);
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261220000000_direct_manager_case_signature.sql'),'utf8');
  assert.match(migration,/submitted_and_signed/);
  assert.match(migration,/actor\.access_role='tier3_manager'/);
});

test('Every tier can save a new regular case with server-required creator and initial status fields',async()=>{
  for(const profile of [
    {id:'tier-1-user',access_tier:1,access_role:'staff'},
    {id:'tier-2-user',access_tier:2,access_role:'staff'},
    {id:'manager',access_tier:3,access_role:'tier3_manager'}
  ]){
    const context=createAppContext();
    vm.runInContext(`
      AUTH.profile=${JSON.stringify(profile)};
      const formValues={f_event:'GP Test',f_description:'Sachliche Fallbeschreibung'};
      document.getElementById=id=>({value:formValues[id]||'',checked:false});
      persist.cases=async()=>{};
      addCaseActivity=()=>{};
      showSavingToast=()=>{};
      showSaveToast=()=>{};
      go=()=>{};
    `,context);
    const caseId=await vm.runInContext(`saveCase('',false)`,context);
    const created=JSON.parse(JSON.stringify(vm.runInContext(`DB.cases[0]`,context)));
    assert.ok(caseId);
    assert.equal(created.createdById,profile.id);
    assert.equal(created.createdByTier,profile.access_tier);
    assert.equal(created.status,'Neu');
    assert.equal(created.decision,'Keine weitere Untersuchung erforderlich');
    assert.equal(created.penaltyPoints,0);
    assert.equal(created.processCode,undefined);
  }
});

test('Vehicle damage claims are restricted to Tier 3 and document insurance versus team liability',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-1',access_tier:1};`,context);
  assert.equal(vm.runInContext(`canAccessPage('vehicle-damage-claims')`,context),false);
  assert.match(vm.runInContext(`pageVehicleDamageClaims()`,context),/nur für Tier 3/);
  vm.runInContext(`AUTH.profile={id:'manager',access_tier:3,access_role:'tier3_manager'};DB.teams=[{id:'causing',name:'Verursacher Team'},{id:'affected',name:'Eigenes Team'}];`,context);
  assert.equal(vm.runInContext(`canAccessPage('vehicle-damage-claims')`,context),true);
  assert.match(vm.runInContext(`damageClaimPaymentSummary({details:{insurance_covered:true,insurer_amount:'1250',currency:'EUR',causing_team_id:'causing'}})`,context),/Teamanteil 0,00/);
  assert.match(vm.runInContext(`damageClaimPaymentSummary({details:{payment_responsibility:'causing_team',invoice_amount:'1250',currency:'EUR',causing_team_id:'causing'}})`,context),/Verursacher Team/);
  assert.match(vm.runInContext(`damageClaimWorkflowGuide()`,context),/Extern abrechnen/);
});

test('Team portal insurance data is Tier-3-only while other workflows remain Tier-2+',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'tier-1',access_tier:1};`,context);
  assert.equal(vm.runInContext(`canAccessPage('team-portals')`,context),false);
  assert.equal(vm.runInContext(`canAccessPage('team-portal')`,context),false);
  vm.runInContext(`
    AUTH.profile={id:'tier-2',access_tier:2};
    DB.teams=[{id:'team-a',name:'Team A',country:'Deutschland',color:'#123456'}];
    DB.drivers=[{id:'driver-a',teamId:'team-a',firstName:'Alex',lastName:'Racer',number:'7'}];
    TEAM_PORTAL.loaded=true;
    TEAM_PORTAL.items=[];
    TEAM_PORTAL.claimOptions=[{id:'claim-a',claim_number:'ZFC-SCH-1',status:'review',event_name:'GP Test'}];
  `,context);
  assert.equal(vm.runInContext(`canAccessPage('team-portals')`,context),true);
  assert.equal(vm.runInContext(`TEAM_PORTAL_INSURANCE_TYPES.length`,context),6);
  const overview=vm.runInContext(`pageTeamPortals()`,context);
  assert.doesNotMatch(overview,/Aktiv dokumentierte Policen/);
  assert.match(overview,/Team A/);
  const portal=vm.runInContext(`pageTeamPortal('team-a')`,context);
  for(const label of ['Fahrervertrag hinterlegen','Ersatzfahrer melden','Anfrage \\/ Unterlage']){
    assert.match(portal,new RegExp(label));
  }
  for(const label of ['Police hinterlegen','Mit Schadenmeldung verknüpfen','Formular-PDFs','ZFC-SCH-1']){
    assert.doesNotMatch(portal,new RegExp(label));
  }
  vm.runInContext(`AUTH.profile={id:'manager',access_tier:3,access_role:'tier3_manager'};TEAM_PORTAL.claimsForTeamId='team-a';`,context);
  const managerPortal=vm.runInContext(`pageTeamPortal('team-a')`,context);
  assert.match(managerPortal,/Police hinterlegen/);
  assert.match(managerPortal,/extern abgeschlossen und bestätigt/);
});

test('Team insurance PDFs are labeled as non-binding templates and preserve linked claims',()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'tier-3',access_tier:3,access_role:'staff'};
    DB.teams=[{id:'team-a',name:'Team A'}];
    TEAM_PORTAL.claimOptions=[{id:'claim-a',claim_number:'ZFC-SCH-1',status:'review',event_name:'GP Test'}];
    TEAM_PORTAL.items=[{id:'policy-a',team_id:'team-a',item_type:'insurance',status:'requested',claim_id:'claim-a',updated_at:'2026-12-17T10:00:00Z',data:{policy_type:'vehicle_damage',contract_number:'POL-42',notes:'Werkstattdeckung'}}];
    let pdfText=[],pdfFilename='';
    const pdfMock={setFont(){},setFontSize(){},setTextColor(){},setDrawColor(){},line(){},text(value){pdfText.push(String(value));},splitTextToSize(value){return [String(value)];},addPage(){},getNumberOfPages(){return 1;},setPage(){},save(value){pdfFilename=value;}};
    window.jspdf={jsPDF:function(){return pdfMock;}};
  `,context);
  vm.runInContext(`downloadTeamPortalFormPdf('team-a','insurance','policy-a')`,context);
  const rendered=vm.runInContext('pdfText.join(" ")',context);
  assert.match(rendered,/ZFC-SCH-1/);
  assert.match(rendered,/Keine Versicherungsvermittlung/);
  assert.match(vm.runInContext('pdfFilename',context),/insurance-dokument\.pdf/);
});

test('Damage claim realtime updates refresh the list without replacing an open edit form',()=>{
  const context=createAppContext();
  vm.runInContext(`
    DB.vehicleDamageClaims=[{id:'claim-1',updated_at:'2026-12-15T10:00:00Z',details:{event:'Alt'}}];
    ROUTE={page:'vehicle-damage-claims',id:'claim-1'};
    DAMAGE_CLAIMS.editingUpdatedAt='2026-12-15T10:00:00Z';
    let renderCount=0;render=()=>{renderCount++;};
    applyVehicleDamageClaimChange({eventType:'UPDATE',new:{id:'claim-1',updated_at:'2026-12-15T11:00:00Z',details:{event:'Neu'}}});
    applyVehicleDamageClaimChange({eventType:'UPDATE',new:{id:'claim-1',updated_at:'2026-12-15T10:30:00Z',details:{event:'Veraltet'}}});
  `,context);
  assert.equal(vm.runInContext('DB.vehicleDamageClaims[0].details.event',context),'Neu');
  assert.equal(vm.runInContext('renderCount',context),0);

  vm.runInContext(`
    ROUTE.id=null;
    applyVehicleDamageClaimChange({eventType:'UPDATE',new:{id:'claim-1',updated_at:'2026-12-15T12:00:00Z',details:{event:'Aktuell'}}});
    let accessMessage='';
    showAccessNotice=message=>{accessMessage=message;};
    document.getElementById=id=>({value:({
      damage_incident_date:'2026-12-15',damage_event:'GP Test',damage_vehicle_number:'17',
      damage_causing_team_id:'team-a',damage_affected_team_id:'team-b',
      damage_circumstances:'Incident details',damage_damage_description:'Damage details',
      damage_currency:'EUR'
    })[id]||''});
    AUTH.profile={id:'manager',access_tier:3};
    SUPABASE.client={from(){throw new Error('stale form must not write');}};
  `,context);
  return vm.runInContext(`saveVehicleDamageClaim('claim-1')`,context).then(()=>{
    assert.equal(vm.runInContext('renderCount',context),1);
    assert.match(vm.runInContext('accessMessage',context),/während deiner Bearbeitung geändert/);
    assert.equal(vm.runInContext('DB.vehicleDamageClaims[0].details.event',context),'Aktuell');
  });
});

test('Damage claim PDF contains evidence, invoice, insurance decision, and external-payment disclaimer',()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'manager',access_tier:3};
    let pdfText=[],pdfFilename='';
    const pdfMock={setFont(){},setFontSize(){},setTextColor(){},setDrawColor(){},line(){},text(value){pdfText.push(String(value));},splitTextToSize(value){return [String(value)];},addPage(){},getNumberOfPages(){return 1;},setPage(){},save(value){pdfFilename=value;}};
    window.jspdf={jsPDF:function(){return pdfMock;}};
    DB.vehicleDamageClaims=[{id:'claim-1',claim_number:'ZFC-SCH-2026-001',status:'approved',created_at:'2026-12-15T10:00:00Z',updated_at:'2026-12-15T11:00:00Z',details:{event:'GP Test',vehicle_number:'17',causing_team_id:'team-a',affected_team_id:'team-b',evidence:'Replay: https://example.test/replay',invoice_number:'INV-42',invoice_amount:'1250',currency:'EUR',insurance_covered:true,insurer_amount:'1250',payment_responsibility:'insurance'},history:[{ts:'2026-12-15T10:00:00Z',action:'Schaden anerkannt',actorName:'Manager',actorTier:3,reason:'Belege geprüft'}]}];
  `,context);
  vm.runInContext(`downloadVehicleDamageClaimPdf('claim-1')`,context);
  const rendered=JSON.parse(JSON.stringify(vm.runInContext('pdfText.join(" ")',context)));
  assert.match(rendered,/INV-42/);
  assert.match(rendered,/https:\/\/example\.test\/replay/);
  assert.match(rendered,/Diese Akte veranlasst keine Buchung/);
  assert.match(vm.runInContext('pdfFilename',context),/ZFC-SCH-2026-001-akte-abrechnung\.pdf/);
});

test('ZFC Care coverage records a zero team share without writing to team finance',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'manager',display_name:'Manager',access_tier:3};
    const initial={id:'claim-1',claim_number:'ZFC-SCH-1',status:'approved',updated_at:'2026-12-15T10:00:00Z',details:{invoice_amount:'900',currency:'EUR',causing_team_id:'team-a',affected_team_id:'team-b',payment_responsibility:'causing_team'},history:[]};
    DB.vehicleDamageClaims=[initial];DB.finance=[{id:'finance-1',amount:42}];
    let updatePayload={},updateTable='';
    const query={update(payload){updatePayload=payload;return this;},eq(){return this;},select(){return this;},single(){return Promise.resolve({data:{...DB.vehicleDamageClaims[0],...updatePayload,updated_at:'2026-12-15T11:00:00Z'},error:null});}};
    SUPABASE.client={from(table){updateTable=table;return query;}};
    window.prompt=()=> 'Versicherung hat die Rechnung bestätigt.';
    showAccessNotice=()=>{};render=()=>{};
  `,context);
  await vm.runInContext(`actOnVehicleDamageClaim('claim-1','insure')`,context);
  assert.equal(vm.runInContext('updateTable',context),'zfc_vehicle_damage_claims');
  assert.equal(vm.runInContext('updatePayload.status',context),'approved');
  assert.equal(vm.runInContext('updatePayload.details.insurance_covered',context),true);
  assert.equal(vm.runInContext('updatePayload.details.payment_responsibility',context),'insurance');
  assert.match(vm.runInContext(`damageClaimPaymentSummary(DB.vehicleDamageClaims[0])`,context),/Teamanteil 0,00/);
  assert.equal(vm.runInContext('DB.finance[0].amount',context),42);
});

test('Vehicle damage claim storage is restricted by RLS and stamps the Tier-3 actor',()=>{
  const schema=fs.readFileSync(require.resolve('../supabase_schema.sql'),'utf8');
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261217000000_vehicle_damage_claims.sql'),'utf8');
  for(const sql of [schema,migration]){
    assert.match(sql,/create table if not exists public\.zfc_vehicle_damage_claims/);
    assert.match(sql,/create policy zfc_vehicle_damage_claims_tier3_all[\s\S]*?public\.zfc_current_tier\(\) >= 3/);
    assert.match(sql,/Schadenmeldungen dürfen nur durch Tier 3 bearbeitet werden/);
    assert.match(sql,/new\.updated_by := auth\.uid\(\)/);
    assert.match(sql,/grant select, insert, update on public\.zfc_vehicle_damage_claims to authenticated/);
  }
  assert.match(migration,/tablename='zfc_vehicle_damage_claims'/);
  assert.match(appSource,/table:'zfc_vehicle_damage_claims'[\s\S]*?applyVehicleDamageClaimChange/);
});

test('Team portal insurance data is protected by Tier-3 RLS and claim references reveal only team-specific summaries',()=>{
  const migration=fs.readFileSync(require.resolve('../supabase/migrations/20261219000000_case_access_and_manager_signature.sql'),'utf8');
  assert.match(schema,/create table if not exists public\.zfc_team_portal_items/);
  assert.match(schema,/create policy zfc_team_portal_items_read[\s\S]*?public\.zfc_current_tier\(\) >= 3[\s\S]*?item_type <> 'insurance'/);
  assert.match(schema,/Teamportale dürfen nur ab Tier 2 bearbeitet werden/);
  assert.match(schema,/references public\.zfc_vehicle_damage_claims\(id\) on delete restrict/);
  assert.match(schema,/zfc_team_portal_damage_claim_options/);
  assert.match(schema,/public\.zfc_current_tier\(\) < 3 or auth\.uid\(\) is null/);
  assert.match(schema,/vehicle_damage','third_party_liability','driver_accident','equipment','event_cancellation','legal_protection/);
  assert.match(migration,/create policy zfc_team_portal_items_read[\s\S]*?public\.zfc_current_tier\(\) >= 3[\s\S]*?item_type <> 'insurance'/);
  assert.match(migration,/new\.item_type='insurance' and actor_tier < 3/);
  assert.match(migration,/access_role='tier3_manager'/);
  assert.match(appSource,/table:'zfc_team_portal_items'[\s\S]*?applyTeamPortalItemChange/);
});

test('Expired Team portal JWTs refresh the session and retry the load once',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'manager',display_name:'Manager',access_tier:3};
    AUTH.session={user:{id:'manager'}};
    TEAM_PORTAL.loaded=false;TEAM_PORTAL.loading=false;TEAM_PORTAL.error='';
    let queryCount=0,refreshCount=0;
    SUPABASE.client={
      auth:{
        getSession:async()=>({data:{session:{expires_at:1,user:{id:'manager'}}},error:null}),
        refreshSession:async()=>{refreshCount++;return {data:{session:{expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'manager'}}},error:null};}
      },
      from:table=>{
        if(table!=='zfc_team_portal_items') throw new Error('Unexpected table '+table);
        return {
          select(){return this;},
          order:async()=>{
            queryCount++;
            if(queryCount===1) return {data:null,error:{message:'JWT expired'}};
            return {data:[{id:'item-1',team_id:'team-a',item_type:'driver_contract',title:'Vertrag',data:{}}],error:null};
          }
        };
      }
    };
  `,context);
  await vm.runInContext(`loadTeamPortalData()`,context);
  assert.equal(vm.runInContext('queryCount',context),2);
  assert.equal(vm.runInContext('refreshCount',context),1);
  assert.equal(vm.runInContext('TEAM_PORTAL.loaded',context),true);
  assert.equal(vm.runInContext('TEAM_PORTAL.items.length',context),1);
  assert.equal(vm.runInContext('TEAM_PORTAL.error',context),'');
  assert.match(appSource,/isExpiredJwtError[\s\S]*ensureFreshSupabaseSession/);
});

test('Team portal sessions use persistent auth and a continuous keepalive refresh',()=>{
  const context=createAppContext();
  assert.match(appSource,/persistSession:true/);
  assert.match(appSource,/autoRefreshToken:true/);
  assert.match(appSource,/setInterval\(keepSupabaseSessionAlive,10\*60\*1000\)/);
  assert.match(appSource,/visibilitychange/);
  assert.match(appSource,/window\.addEventListener/);
});

test('case save does not report success when the shared Supabase sync fails',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    console={error(){}};
    AUTH.profile={id:'staff',access_tier:1};
    window.localStorage={setItem(){}};
    document.getElementById=id=>({value:({f_event:'GP Test',f_description:'Incident details'})[id]||'',checked:false});
    let accessMessage='',successMessage='';
    showAccessNotice=message=>{accessMessage=message;};
    showSavingToast=()=>{};hideSaveToast=()=>{};
    showSaveToast=message=>{successMessage=message;};
    let syncCount=0;
    persist.caseActivityLog=()=>{throw new Error('case activity must share the case save');};
    persist.cases=async()=>{syncCount++;SUPABASE.lastSyncError=new Error('network unavailable');};
    SUPABASE.client={};
  `,context);
  await vm.runInContext(`saveCase('',false)`,context);
  assert.equal(vm.runInContext('DB.cases.length',context),0);
  assert.equal(vm.runInContext('DB.caseActivityLog.length',context),0);
  assert.equal(vm.runInContext('syncCount',context),1);
  assert.match(vm.runInContext('accessMessage',context),/Akte konnte nicht gespeichert werden.*network unavailable/);
  assert.equal(vm.runInContext('successMessage',context),'');
});

test('Quick documents offer ready-to-fill request, race report, notice, and review PDFs',()=>{
  const context=createAppContext();
  vm.runInContext(`AUTH.profile={id:'staff',display_name:'Steward',access_tier:1};DB.documentTemplates=[];`,context);
  const page=vm.runInContext('pageQuickDocuments()',context);
  for(const title of ['Antrag an ZFC Racing','Rennvorfallmeldung','Offizielle Mitteilung','Teilnahme- oder Änderungsantrag','Prüf- und Freigabevermerk','Allgemeines Schreiben']) {
    assert.ok(page.includes(title),`Quick documents should include ${title}`);
  }
  assert.match(page,/quickDocumentPreview/);
  assert.match(page,/PDF erstellen und herunterladen/);
  assert.match(page,/nicht automatisch in einer Akte gespeichert/);
});

test('Quick-document PDF paginates long form answers and includes a clear output status',()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'staff',display_name:'Steward',access_tier:1};DB.documentTemplates=[];
    const values={quickDocumentType:{value:'race-report'},quickDocumentStatus:{value:'Ausfertigung'}};
    document.getElementById=id=>values[id]||null;
    let activePage=1,pdfText=[],filename='';
    const pdfMock={
      setFont(){},setFontSize(){},setTextColor(){},setDrawColor(){},setLineWidth(){},line(){},
      text(value,x,y){pdfText.push({value:String(value),page:activePage,y});},
      splitTextToSize(value){const text=String(value);return text.match(/.{1,28}/g)||[''];},
      addPage(){activePage++;},getNumberOfPages(){return activePage;},setPage(page){activePage=page;},
      save(value){filename=value;}
    };
    window.jspdf={jsPDF:function(){return pdfMock;}};
    for(let i=0;i<9;i++) values['quickDocumentField'+i]={value:'Langer Sachverhalt '.repeat(55)};
    let accessMessage='';showAccessNotice=message=>{accessMessage=message;};
  `,context);
  vm.runInContext('downloadQuickDocumentPdf()',context);
  assert.equal(vm.runInContext('accessMessage',context),'');
  assert.match(vm.runInContext('filename',context),/rennvorfallmeldung-ausfertigung/);
  assert.ok(vm.runInContext('activePage',context)>1,'long answers should continue on additional pages');
  const pdfText=JSON.parse(JSON.stringify(vm.runInContext('pdfText.map(item=>item.value).join(" ")',context)));
  assert.match(pdfText,/AUSFERTIGUNG/);
  assert.match(pdfText,/Langer Sachverhalt/);
  assert.match(pdfText,/Seite 2 \//);
});

test('Publishing a Database KB entry requires a fresh preview of the saved content',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'manager',access_tier:3};
    const values={
      kbTitle:{value:'Test-Richtlinie'},kbCategory:{value:'Richtlinie'},kbSummary:{value:'Kurzinfo'},
      kbContent:{value:'Vollständiger Inhalt'},kbKeywords:{value:'Rennen\\nAntrag'},kbPublished:{checked:true}
    };
    const preview={innerHTML:''},note={textContent:''},form={dataset:{},querySelector(){return note;}};
    document.getElementById=id=>values[id]||null;
    document.querySelector=selector=>selector==='.database-kb-editor form'?form:null;
    let databaseWrites=0,accessMessage='';
    showAccessNotice=message=>{accessMessage=message;};
    SUPABASE.client={from(){databaseWrites++;throw new Error('Should not write before preview');}};
  `,context);
  await vm.runInContext(`saveDatabaseKBEntry({preventDefault(){}})`,context);
  assert.equal(vm.runInContext('databaseWrites',context),0);
  assert.match(vm.runInContext('accessMessage',context),/Vorschau/);
  vm.runInContext(`
    document.getElementById=id=>id==='databaseKBPreview'?preview:values[id]||null;
  `,context);
  vm.runInContext('previewDatabaseKBEntry()',context);
  assert.match(vm.runInContext('preview.innerHTML',context),/Test-Richtlinie/);
  assert.match(vm.runInContext('preview.innerHTML',context),/VORSCHAU · NICHT VERÖFFENTLICHT/);
  vm.runInContext('invalidateKnowledgePreview(form)',context);
  assert.equal(vm.runInContext('form.dataset.previewSignature',context),'');
  assert.match(vm.runInContext('note.textContent',context),/Änderungen erkannt/);
});

test('Publishing a custom document form to the Database KB also requires its preview',async()=>{
  const context=createAppContext();
  vm.runInContext(`
    AUTH.profile={id:'manager',access_tier:3};ROUTE={page:'document-templates',id:null};DB.documentTemplates=[];
    const values={
      templateTitle:{value:'Team-Antrag'},templateDescription:{value:'Kurze Team-Anträge'},
      templateFields:{value:'Team\\nBegründung'},templateKeywords:{value:'Team\\nAntrag'},
      templateKB:{checked:true},templatePublished:{checked:true}
    };
    const preview={innerHTML:''},note={textContent:''},form={dataset:{},querySelector(){return note;}};
    document.getElementById=id=>values[id]||null;
    document.querySelector=selector=>selector==='.management-card-grid form'?form:null;
    document.querySelectorAll=selector=>selector==='input[name="templateTier"]:checked'?[{value:'1'},{value:'2'}]:[];
    let databaseWrites=0,accessMessage='';
    showAccessNotice=message=>{accessMessage=message;};
    SUPABASE.client={from(){databaseWrites++;throw new Error('Should not write before preview');}};
  `,context);
  await vm.runInContext(`saveDocumentTemplate({preventDefault(){}})`,context);
  assert.equal(vm.runInContext('databaseWrites',context),0);
  assert.match(vm.runInContext('accessMessage',context),/Database-KB-Vorschau/);
  vm.runInContext(`document.getElementById=id=>id==='documentTemplateKBPreview'?preview:values[id]||null;`,context);
  vm.runInContext('previewDocumentTemplateForKB()',context);
  assert.match(vm.runInContext('preview.innerHTML',context),/Team-Antrag/);
  assert.match(vm.runInContext('preview.innerHTML',context),/Fertigformular/);
});

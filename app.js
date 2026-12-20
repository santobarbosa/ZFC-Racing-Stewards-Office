
/* ============================= DATA LAYER ============================= */
// Supabase-Verbindung hier eintragen (Project Settings > API):
// Nur den anon/public-Key verwenden, niemals den service_role-Key.
const SUPABASE_CONFIG = {
  url: 'https://ktvcwyrsayoggjiapnln.supabase.co', // Project URL, z. B. https://xxxx.supabase.co
  anonKey: 'sb_publishable_EEM214FLVj0CA3hkPq4BCg_1dFAZmvr' // anon/public key
};
const DB = { teams: [], drivers: [], cases: [], caseDocuments: [], caseDocumentEvents: [], transfers: [], finance: [], financeSettings: null, esportSetups: [], marketRequests: [], escalations: [], caseActivityLog: [], deletedCaseLog: [], processDefinitions: [], documentTemplates: [], caseProcessRequests: [], databaseKBEntries: [], caseSubmissions: [], caseReviewProfiles: [], vehicleDamageClaims: [] };
const KEYS = { teams:'zfc_teams_v1', drivers:'zfc_drivers_v1', cases:'zfc_cases_v1', transfers:'zfc_transfers_v1', finance:'zfc_finance_v1', financeSettings:'zfc_finance_settings_v1', esportSetups:'zfc_esport_setups_v1', marketRequests:'zfc_market_requests_v1', escalations:'zfc_escalations_v1', caseActivityLog:'zfc_case_activity_log_v1', deletedCaseLog:'zfc_deleted_case_log_v1', supabase:'zfc_supabase_config_v1' };
let SUPABASE = { client:null, channel:null, applyingRemote:false, status:'Nicht verbunden', baseState:null, lastSyncError:null, sessionKeepaliveTimer:null };
let AUTH = { session:null, profile:null, authSubscription:null, loginIntroRequested:false };
let TIER_CHAT = { messages:[], loading:false, sending:false, error:'', connected:false };
const CASE_DOCUMENTS = { loading:new Set(), loaded:new Set(), errorByCase:new Map(), saving:false };
const CASE_FINANCIAL = { loading:new Set(), loaded:new Set(), records:new Map(), errors:new Map() };
const CASE_REVIEW = { profilesLoading:false, profilesLoaded:false, profilesError:'' };
const DAMAGE_CLAIMS = { loading:false, loaded:false, error:'', editingUpdatedAt:'' };
const TEAM_PORTAL = { items:[], loading:false, loaded:false, error:'', claimOptions:[], claimsLoading:false, claimsError:'', claimsForTeamId:'' };
const TEAM_PORTAL_INSURANCE_TYPES = [
  {id:'vehicle_damage',title:'Fahrzeug-Schadenversicherung',description:'Reparaturkosten und dokumentierte Fahrzeugschäden.'},
  {id:'third_party_liability',title:'Haftpflichtversicherung',description:'Schäden gegenüber anderen Teams und Dritten.'},
  {id:'driver_accident',title:'Fahrer-Unfallversicherung',description:'Unfallbedingte Leistungen für gemeldete Fahrer.'},
  {id:'equipment',title:'Ausrüstungs- und Technikversicherung',description:'Team-Equipment, Sim-Racing-Hardware und Technik.'},
  {id:'event_cancellation',title:'Event-Ausfallversicherung',description:'Dokumentierte Kosten bei Ausfall oder Abbruch eines Events.'},
  {id:'legal_protection',title:'Rechtsschutzversicherung',description:'Unterstützung bei versicherungsbezogenen Rechtsfällen.'}
];
const QUICK_DOCUMENT_PRESETS = [
  {key:'request',title:'Antrag an ZFC Racing',description:'Strukturierter Antrag mit Begründung und gewünschter Maßnahme.',fields:['Antragsteller / Team','Antragsart','Betreff','Sachverhalt und Begründung','Beantragte Maßnahme','Gewünschter Termin / Frist','Anlagen und Nachweise']},
  {key:'race-report',title:'Rennvorfallmeldung',description:'Meldung eines Vorfalls während eines Rennens oder einer Session.',fields:['Event / Grand Prix','Session und Runde / Zeitpunkt','Meldende Person / Team','Beteiligte Fahrer / Teams','Streckenabschnitt','Sachverhalt','Beobachtete Folgen','Beweise / Replay-Referenzen','Gewünschte Prüfung']},
  {key:'official-notice',title:'Offizielle Mitteilung',description:'Formelle Mitteilung an Fahrer, Team oder Liga.',fields:['Empfänger / Team','Betreff','Bezug / Aktenzeichen','Mitteilung','Erforderliche Rückmeldung oder Maßnahme','Frist / Gültigkeitsdatum','Kontaktstelle']},
  {key:'participation',title:'Teilnahme- oder Änderungsantrag',description:'Antrag auf Teilnahme, Abmeldung oder Änderung einer Meldung.',fields:['Antragsteller / Team','Event / Session','Beantragte Änderung','Betroffene Fahrer / Fahrzeuge','Begründung','Gültig ab / Frist','Anlagen / Nachweise']},
  {key:'review-note',title:'Prüf- und Freigabevermerk',description:'Nachvollziehbarer interner Vermerk zu einer Prüfung oder Freigabe.',fields:['Prüfgegenstand','Zuständige Stelle / Prüfer','Prüfgrundlage','Ergebnis der Prüfung','Begründung und offene Punkte','Entscheidung / Freigabeumfang','Nächste Schritte']},
  {key:'general-letter',title:'Allgemeines Schreiben',description:'Freies, sauber gegliedertes Schreiben mit Empfänger und Signatur.',fields:['Empfänger','Betreff','Anlass und Bezug','Nachricht','Gewünschte Reaktion / Frist','Anlagen']}
];
const HR = { profiles:[], staffRecords:[], reviews:[], training:[], activity:[], loading:false, loaded:false, refreshQueued:false, error:'', editingReviewId:null, editingTrainingId:null };
let JARVES_BOOT_TIMERS=[];
let syncQueue = Promise.resolve();

function uid(){ return (crypto.randomUUID? crypto.randomUUID() : 'id-'+Date.now()+'-'+Math.random().toString(16).slice(2)); }
function esc(s){ return (s===undefined||s===null?'':String(s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escAttr(s){ return esc(s).replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function nl2br(s){ return esc(s).replace(/\n/g,'<br>'); }
function fmtDate(d){ if(!d) return '—'; try{ const dt=new Date(d+'T00:00:00'); return dt.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}); }catch(e){return d;} }
function fmtDateTime(ts){ if(!ts) return '—'; const dt=new Date(ts); return dt.toLocaleDateString('de-DE')+' '+dt.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}); }
function today(){ return new Date().toISOString().slice(0,10); }

function defaultTeams(){
  return [
    {id:'redbull',name:'Red Bull Racing',color:'#1E41FF',country:'Österreich'},
    {id:'ferrari',name:'Ferrari',color:'#E8002D',country:'Italien'},
    {id:'mercedes',name:'Mercedes',color:'#00D7B6',country:'Deutschland'},
    {id:'mclaren',name:'McLaren',color:'#FF8000',country:'Vereinigtes Königreich'},
    {id:'astonmartin',name:'Aston Martin',color:'#00594F',country:'Vereinigtes Königreich'},
    {id:'alpine',name:'Alpine',color:'#2173B8',country:'Frankreich'},
    {id:'haas',name:'Haas',color:'#E6E6E6',country:'USA'},
    {id:'williams',name:'Williams',color:'#00A3E0',country:'Vereinigtes Königreich'},
    {id:'racingbulls',name:'Racing Bulls',color:'#6C98FF',country:'Italien'},
    {id:'audi',name:'Audi',color:'#BB0A30',country:'Deutschland'},
    {id:'cadillac',name:'Cadillac',color:'#8A8D8F',country:'USA'},
  ];
}
async function saveCaseAndSubmit(route){
  if(!['review','signature'].includes(route)){ showAccessNotice('Ungültiger Übergabeweg.'); return; }
  if(!ROUTE.id){ showAccessNotice('Bitte speichere die Akte zuerst. Danach kannst du Verwarnungen und weitere Unterlagen ergänzen und sie am Aktenende einsenden.'); return; }
  const savedCaseId=await saveCase(ROUTE.id,false);
  if(!savedCaseId) return;
  await submitCaseForReview(savedCaseId,route);
}
const TEAM_LOGOS = {
  redbull:'https://cdn.simpleicons.org/redbull/ffffff',
  ferrari:'https://cdn.simpleicons.org/ferrari/ffffff',
  mercedes:'https://upload.wikimedia.org/wikipedia/commons/f/fa/Mercedes-Benz_AMG_Petronas_Formula_One_Team_Logo_Wheelsology.JPG',
  mclaren:'https://cdn.simpleicons.org/mclaren/ffffff',
  astonmartin:'https://cdn.simpleicons.org/astonmartin/ffffff',
  alpine:'https://upload.wikimedia.org/wikipedia/commons/7/7e/Alpine_F1_Team_Logo.svg',
  haas:'https://upload.wikimedia.org/wikipedia/commons/0/08/Haas_F1_Team_logo_2019.svg',
  williams:'https://upload.wikimedia.org/wikipedia/commons/8/8d/Williams_Racing_Logo_2024.webp',
  racingbulls:'https://www.visacashapprb.com/favicon.ico',
  audi:'https://cdn.simpleicons.org/audi/ffffff',
  cadillac:'https://cdn.simpleicons.org/cadillac/ffffff'
};
function teamInitials(team){
  return String(team?.name||'Team').split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase();
}
function teamLogo(team){ return TEAM_LOGOS[team?.id]||''; }
function openFinanceTeam(teamId, button){
  if(button){
    button.querySelector('.team-logo')?.classList.add('is-opening');
    setTimeout(()=>go('finance',teamId),420);
  }else go('finance',teamId);
}
const DRIVER_SUGGESTIONS = {
  redbull:['Max Verstappen','Isack Hadjar'], ferrari:['Charles Leclerc','Lewis Hamilton'],
  mercedes:['George Russell','Kimi Antonelli'], mclaren:['Lando Norris','Oscar Piastri'],
  astonmartin:['Fernando Alonso','Lance Stroll'], alpine:['Pierre Gasly','Franco Colapinto'],
  haas:['Oliver Bearman','Esteban Ocon'], williams:['Alex Albon','Carlos Sainz'],
  racingbulls:['Liam Lawson','Arvid Lindblad'], audi:['Nico Hülkenberg','Gabriel Bortoleto'],
  cadillac:['Valtteri Bottas','Sergio Pérez'],
};

const CATEGORIES = [
  "Kollision zwischen Fahrern","Gefährliches oder gefährdendes Fahren",
  "Verlassen der Strecke und dauerhafter Vorteil","Missachtung von Flaggen (Blau/Gelb/Rot)",
  "Missachtung von Anweisungen der Rennleitung","Blockieren im Qualifying",
  "Unsportliches Verhalten","Boxenstopp-Vergehen (Unsafe Release / Speeding)",
  "Startvergehen (Jump Start / Formation Lap)","Verstoß gegen Parc-Fermé-Bedingungen",
  "Technisches Reglementvergehen","Verstoß gegen das Sportliche Reglement (allgemein)",
  "Verhalten unter Safety Car / Virtual Safety Car","Sonstiger Vorfall"
];
const WARNING_CATEGORIES = [
  'Unnötiges Verteidigen ohne realistische Chance','Zu spätes Erkennen eines Überholmanövers','Fehlende Übersicht im Zweikampf','Angriff ohne ausreichende Überlappung','Überoptimistischer Bremspunkt','Überstürztes Zurückerobern einer Position','Nichtbeachten des Fahrzeugabstands','Unklare Linienwahl im Verkehr','Unnötiger Spurwechsel auf der Geraden','Fehlerhafte Priorisierung von Risiko und Vorteil','Nichtbeachten des besseren Kurvenausganges','Zu aggressives Einlenken neben einem Fahrzeug','Mangelhafte Vorbereitung eines Überholversuchs','Fehlende Anpassung an Reifen und Fahrzeugzustand','Ignorieren einer erkennbaren Gefahrensituation','Unnötiges Beschleunigen in eine unsichere Lücke','Fehlende Geduld hinter einem langsameren Fahrzeug','Falsche Einschätzung der Kurvengeschwindigkeit','Nichtbeachten des toten Winkels','Unnötiges Abdrängen im Positionskampf','Fehlende Reaktion auf einen Fehler des Gegners','Unkontrollierter Angriff nach dem Bremspunkt','Vermeidbares Fahren auf der falschen Linie','Mangelnde Beurteilung der Verkehrsdichte','Unnötige Reaktion auf einen Positionsverlust','Fehlende Rücksicht nach einem Fahrfehler','Nichtbeachten der Rennphase','Unnötige Provokation im Zweikampf','Fehlende Kommunikation bei Team- oder Verkehrssituation','Wiederholter Mangel an Rennintelligenz'
];
const WARNING_TEXTS = [
  'Eine Verteidigungslinie ist nur dann sinnvoll, wenn sie kontrolliert gefahren werden kann und den Angriff nicht unverhältnismäßig gefährdet. Künftig ist der Positionsgewinn gegen das Risiko für beide Fahrzeuge abzuwägen.',
  'Der Angriff des nachfolgenden Fahrzeugs wurde zu spät in die eigene Einschätzung einbezogen. Bitte Spiegel, Seitenraum und Annäherung frühzeitig beobachten, damit eine ruhige und vorhersehbare Reaktion möglich bleibt.',
  'Im direkten Zweikampf fehlte der notwendige Überblick über Position und Bewegungen beider Fahrzeuge. Vor dem nächsten Richtungs- oder Bremsmanöver ist die Situation vollständig zu erfassen.',
  'Zum Zeitpunkt des Angriffs bestand noch keine ausreichende Überlappung für ein sicheres Nebeneinander. Ein Überholversuch sollte erst fortgesetzt werden, wenn Raum und Position dafür tatsächlich gegeben sind.',
  'Der gewählte Bremspunkt ließ zu wenig Reserve, um das Fahrzeug sicher zu verzögern und die Kurve kontrolliert zu durchfahren. Künftig ist der Anhalteweg an Tempo, Grip und Verkehr anzupassen.',
  'Der Versuch, die Position unmittelbar zurückzugewinnen, erfolgte ohne ausreichende Vorbereitung. Nach einem Positionsverlust ist zunächst eine sichere Ausgangslage für einen neuen Angriff herzustellen.',
  'Der Abstand zum vorausfahrenden Fahrzeug wurde nicht ausreichend berücksichtigt. Mehr Sicherheitsreserve verbessert Reaktionszeit und Kontrolle, besonders beim Bremsen und bei wechselnder Geschwindigkeit.',
  'Die gefahrene Linie war für die übrigen Fahrzeuge im Verkehr nicht klar vorhersehbar. Bitte eine eindeutige Linie wählen und Änderungen so früh ankündigen, dass andere darauf reagieren können.',
  'Der zusätzliche Spurwechsel auf der Geraden brachte keinen notwendigen Sicherheitsgewinn und erschwerte die Einschätzung des Fahrzeugs. Künftig die Linie ruhig halten und Richtungswechsel auf das Erforderliche beschränken.',
  'Der mögliche Positions- oder Zeitgewinn wurde höher gewichtet als die absehbare Gefahr des Manövers. Eine kurze Einschätzung der Folgen für alle Beteiligten hätte hier eine kontrolliertere Wahl ermöglicht.',
  'Die Annäherung an die Kurve ließ den möglichen besseren Ausgang und die anschließende Beschleunigung außer Acht. Nicht nur der Einlenkpunkt, sondern auch Traktion und Platz am Kurvenausgang gehören zur Manöverplanung.',
  'Das Einlenken erfolgte neben einem anderen Fahrzeug zu abrupt und ließ zu wenig Raum für ein kontrolliertes Nebeneinander. In solchen Situationen ist die Lenkbewegung dosiert auszuführen und die Fahrzeugbreite einzukalkulieren.',
  'Vor dem Überholversuch wurden Position, Abstand und mögliche Ausweichräume nicht ausreichend vorbereitet. Ein Angriff sollte aus einer stabilen Annäherung entstehen, nicht aus einer kurzfristigen Richtungs- oder Bremskorrektur.',
  'Die Fahrzeug- und Reifensituation erforderte eine vorsichtigere Einschätzung von Grip und Bremsverhalten. Das Tempo und die Manöver müssen an den tatsächlichen Zustand angepasst werden, nicht an ideale Bedingungen.',
  'Die erkennbare Gefahrensituation verlangte eine frühere Reaktion. Bei eingeschränkter Sicht, einem querstehenden Fahrzeug oder plötzlich verändertem Verkehr hat die sichere Kontrolle Vorrang vor der Position.',
  'Die Beschleunigung führte in eine Lücke, deren Größe und Stabilität für ein sicheres Einordnen nicht ausreichten. Vor dem Gasgeben muss feststehen, dass der verfügbare Raum bis zum Abschluss des Manövers bestehen bleibt.',
  'Hinter einem langsameren Fahrzeug wurde zu früh eine riskante Lösung gesucht. Geduld schafft Gelegenheit, den Abstand und die Linie zu prüfen und einen Überholversuch mit besseren Erfolgsaussichten einzuleiten.',
  'Die Geschwindigkeit beim Einlenken war für Kurvenradius, Grip und Verkehr zu hoch angesetzt. Ein früheres Anpassen des Tempos erhält die Kontrolle und verhindert, dass andere Fahrzeuge durch eine weite Linie gefährdet werden.',
  'Beim Manöver blieb der Bereich im toten Winkel unzureichend berücksichtigt. Vor einem Spurwechsel oder Einlenken ist zu prüfen, ob sich dort ein Fahrzeug befindet; bei Unsicherheit ist die bisherige Linie beizubehalten.',
  'Im Positionskampf wurde dem anderen Fahrzeug wiederholt zu wenig Raum gelassen. Eine Position darf verteidigt werden, aber nicht dadurch, dass ein bereits belegter Streckenbereich geschlossen wird.',
  'Der Fehler des vorausfahrenden Fahrzeugs erforderte eine angepasste Reaktion, nicht ein unüberlegtes Folgen oder Ausnutzen der Situation. Abstand herstellen und den tatsächlichen Verlauf abwarten, bevor ein neues Manöver begonnen wird.',
  'Der Angriff wurde erst nach dem Bremspunkt eingeleitet und war dadurch nicht mehr zuverlässig kontrollierbar. Überholentscheidungen müssen so früh fallen, dass Bremsen, Einlenken und Raumaufteilung sicher bleiben.',
  'Die gewählte Linie war vermeidbar ungünstig und erschwerte eine kontrollierte Durchfahrt. Künftig ist eine Linie zu wählen, die zum Verkehr passt und sowohl Einlenken als auch Kurvenausgang berücksichtigt.',
  'Die Zahl und Position der Fahrzeuge im Umfeld wurden nicht ausreichend in die Entscheidung einbezogen. In dichtem Verkehr sind größere Reserven und besonders klare, vorhersehbare Bewegungen erforderlich.',
  'Der Positionsverlust führte zu einer unnötigen unmittelbaren Gegenreaktion. Ein Rückstand lässt sich später angreifen; zunächst sind Fahrzeugkontrolle und eine sichere Annäherung wiederherzustellen.',
  'Nach dem eigenen Fahrfehler wurde die Bewegung nicht ausreichend an die Fahrzeuge in der Nähe angepasst. Beim Wiederaufnehmen der Linie muss zuerst geprüft werden, ob dadurch jemand gebremst oder aus dem Weg gedrängt wird.',
  'Die Entscheidung berücksichtigte die aktuelle Rennphase und die damit verbundenen Risiken nicht ausreichend. In Startphase, Neutralisierung und Rennende sind Situation und mögliche Folgen besonders sorgfältig abzuwägen.',
  'Die Reaktion im Zweikampf verschärfte die Situation, ohne einen sportlichen Vorteil zu schaffen. Auch unter Druck sind klare, sachliche Fahrentscheidungen und ein respektvoller Umgang einzuhalten.',
  'Die Abstimmung in der Team- oder Verkehrssituation war nicht eindeutig genug, um Missverständnisse zu vermeiden. Künftige Anweisungen und Bewegungen müssen rechtzeitig und klar kommuniziert werden.',
  'Ein wiederkehrendes Muster vorschneller Entscheidungen wurde trotz der bisherigen Hinweise erneut sichtbar. Erwartet wird eine konsequente Verbesserung bei Übersicht, Geduld und der Einschätzung des Risikos im Zweikampf.'
];
const DECISIONS = [
  "Keine weitere Untersuchung erforderlich","Fall untersucht – keine Strafe",
  "Mündliche Verwarnung","Schriftliche Verwarnung (Reprimand)",
  "Zeitstrafe 5 Sekunden","Zeitstrafe 10 Sekunden","Zeitstrafe 20 Sekunden",
  "Durchfahrtsstrafe (Drive-Through)","Stop-and-Go-Strafe (10s)",
  "Startplatzversetzung","Streichung der Rundenzeit(en)",
  "Disqualifikation (DSQ)","Rennsperre","Sonstige Maßnahme"
];
const LICENSE_AFTER = ["Bleibt uneingeschränkt aktiv","Aktiv, Verwarnung vermerkt","Vorübergehend ausgesetzt","Entzogen"];
const SESSION_TYPES = ["Training","Qualifying","Sprint-Qualifying","Sprint","Rennen","Sonstige Session"];
const CASE_STATUS = ["Neu","Offen","In Untersuchung","Entschieden","Archiviert"];
const PROCESS_APPROVAL_STATUSES = ["Noch nicht vorgelegt","Tier-2-Prüfung ausstehend","Tier-3-Prüfung ausstehend","CEO-Entscheidung ausstehend","Zur Ergänzung zurückgegeben","Freigegeben","Abgelehnt"];
const REPORTED_BY = ["Rennleitung","Steward-Beobachtung","Fahrer-Meldung (Protest)","Team-Meldung","Video-Beweis / Marshalling-System"];
const EVENTS = ["Bahrain","Saudi-Arabien","Australien","Japan","China","Miami","Emilia-Romagna","Monaco","Kanada","Spanien","Österreich","Großbritannien","Belgien","Ungarn","Niederlande","Italien","Aserbaidschan","Singapur","USA (Austin)","Mexiko","Brasilien","Las Vegas","Katar","Abu Dhabi"];
const PLATFORMS = ["PlayStation","Xbox","PC"];
const DIVISIONS = ["Division 1","Division 2","Division 3"];
const LICENSE_CLASS = ["F1 26"];

function loadKey(key, fallback){
  try{
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  }catch(e){
    console.error('load failed', key, e);
    return fallback;
  }
}
function saveKey(key, value){
  try{ window.localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch(e){ console.error('save failed', key, e); alert('Speichern fehlgeschlagen — bitte erneut versuchen.'); return false; }
}
function loadAll(){
  DB.teams = loadKey(KEYS.teams, null);
  if(!DB.teams){ DB.teams = defaultTeams(); saveKey(KEYS.teams, DB.teams); }
  DB.drivers = loadKey(KEYS.drivers, []);
  DB.cases = loadKey(KEYS.cases, []);
  DB.transfers = loadKey(KEYS.transfers, []);
  DB.finance = loadKey(KEYS.finance, []);
  DB.financeSettings = loadKey(KEYS.financeSettings, {season:'2026', startingCapital:0, currency:'EUR', discordWebhookUrl:'', caseWebhookUrl:''});
  DB.esportSetups = loadKey(KEYS.esportSetups, []);
  DB.marketRequests = loadKey(KEYS.marketRequests, []);
  DB.escalations = loadKey(KEYS.escalations, []);
  DB.caseActivityLog = loadKey(KEYS.caseActivityLog, []);
  DB.deletedCaseLog = loadKey(KEYS.deletedCaseLog, []);
}
const persist = {
  teams: ()=>{ saveKey(KEYS.teams, DB.teams); return syncAppState(); },
  drivers: ()=>{ saveKey(KEYS.drivers, DB.drivers); return syncAppState(); },
  cases: ()=>{ saveKey(KEYS.cases, DB.cases); return syncAppState(); },
  transfers: ()=>{ saveKey(KEYS.transfers, DB.transfers); return syncAppState(); },
  finance: ()=>{ saveKey(KEYS.finance, DB.finance); return syncAppState(); },
  financeSettings: ()=>{ saveKey(KEYS.financeSettings, DB.financeSettings); return syncAppState(); },
  esportSetups: ()=>{ saveKey(KEYS.esportSetups, DB.esportSetups); return syncAppState(); },
  marketRequests: ()=>{ saveKey(KEYS.marketRequests, DB.marketRequests); return syncAppState(); },
  escalations: ()=>{ saveKey(KEYS.escalations, DB.escalations); return syncTierEscalations(); },
  caseActivityLog: ()=>{ saveKey(KEYS.caseActivityLog, DB.caseActivityLog); return syncAppState(); },
  deletedCaseLog: ()=>{ saveKey(KEYS.deletedCaseLog, DB.deletedCaseLog); return syncAppState(); },
};
async function syncTierEscalations(){
  if(!SUPABASE.client) return;
  const rows=DB.escalations.map(item=>({id:item.id,case_id:item.caseId||null,target_tier:Number(item.targetTier||3),data:item,updated_at:new Date().toISOString()}));
  if(!rows.length) return;
  const result=await SUPABASE.client.from('zfc_tier_escalations').upsert(rows);
  if(result.error){ SUPABASE.status='Eskalierung konnte nicht synchronisiert werden'; console.warn('Tier-Eskalierungen konnten nicht gespeichert werden',result.error); }
}
function upsertTierChatMessage(message){
  if(!message?.id) return;
  const index=TIER_CHAT.messages.findIndex(item=>item.id===message.id);
  if(index<0) TIER_CHAT.messages.push(message);
  else TIER_CHAT.messages[index]=message;
  TIER_CHAT.messages.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  TIER_CHAT.messages=TIER_CHAT.messages.slice(-100);
  renderTierChatMessages();
}
function renderTierChatMessages(){
  const list=document.getElementById('tierChatMessages');
  if(!list) return;
  if(TIER_CHAT.loading){
    list.innerHTML='<div class="tier-chat-empty">Nachrichten werden geladen …</div>';
  }else if(TIER_CHAT.error&&!TIER_CHAT.messages.length){
    list.innerHTML=`<div class="tier-chat-empty tier-chat-error">${esc(TIER_CHAT.error)}</div>`;
  }else if(!TIER_CHAT.messages.length){
    list.innerHTML='<div class="tier-chat-empty">Noch keine Nachrichten. Starte die Abstimmung zwischen Tier 2 und Tier 3.</div>';
  }else{
    list.innerHTML=TIER_CHAT.messages.map(message=>`<article class="tier-chat-message"><div class="tier-chat-message-head"><strong>${esc(message.sender_name||'Steward')}</strong><span>Tier ${Number(message.sender_tier)||'—'} · ${fmtDateTime(message.created_at)}</span></div><p>${nl2br(message.message)}</p></article>`).join('');
    list.scrollTop=list.scrollHeight;
  }
  const status=document.getElementById('tierChatStatus');
  if(status) status.textContent=TIER_CHAT.error|| (TIER_CHAT.connected?'Live-Chat aktiv':'Verbindung wird hergestellt …');
  const error=document.getElementById('tierChatError');
  if(error) error.textContent=TIER_CHAT.error;
  const sendButton=document.getElementById('tierChatSend');
  if(sendButton) sendButton.disabled=TIER_CHAT.sending;
}
async function loadTierChatMessages(){
  if(!SUPABASE.client) return;
  TIER_CHAT.loading=true;
  TIER_CHAT.error='';
  try{
    const result=await SUPABASE.client.from('zfc_tier_chat_messages').select('id,sender_id,sender_name,sender_tier,message,created_at').order('created_at',{ascending:false}).limit(100);
    if(result.error) throw result.error;
    if(!Array.isArray(result.data)) throw new Error('Supabase hat keine Nachrichtenliste zurückgegeben.');
    const messagesById=new Map([...result.data.reverse(),...TIER_CHAT.messages].map(message=>[message.id,message]));
    TIER_CHAT.messages=[...messagesById.values()].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).slice(-100);
  }catch(error){
    TIER_CHAT.error=`Chat konnte nicht geladen werden: ${error.message||'Unbekannter Fehler'}`;
    console.warn('Tier-Chat konnte nicht geladen werden',error);
  }finally{
    TIER_CHAT.loading=false;
  }
}
async function sendTierChatMessage(){
  const input=document.getElementById('tierChatInput');
  const message=input?.value.trim()||'';
  if(TIER_CHAT.sending) return;
  if(!message){
    TIER_CHAT.error='Bitte gib eine Nachricht ein.';
    renderTierChatMessages();
    input?.focus();
    return;
  }
  if(!SUPABASE.client||!AUTH.session){
    TIER_CHAT.error='Chat nicht verfügbar. Bitte erneut anmelden.';
    renderTierChatMessages();
    return;
  }
  TIER_CHAT.sending=true;
  TIER_CHAT.error='';
  renderTierChatMessages();
  try{
    const result=await SUPABASE.client.from('zfc_tier_chat_messages')
      .insert({sender_id:AUTH.session.user.id,message})
      .select('id,sender_id,sender_name,sender_tier,message,created_at').single();
    if(result.error) throw result.error;
    if(!result.data) throw new Error('Supabase hat keine gespeicherte Nachricht zurückgegeben.');
    if(input) input.value='';
    TIER_CHAT.error='';
    upsertTierChatMessage(result.data);
  }catch(error){
    TIER_CHAT.error=`Nachricht konnte nicht gesendet werden: ${error.message||'Unbekannter Fehler'}`;
    console.warn('Tier-Chat-Nachricht konnte nicht gesendet werden',error);
  }finally{
    TIER_CHAT.sending=false;
    renderTierChatMessages();
  }
}

function financeAmount(value){ return Number(value||0).toLocaleString('de-DE',{style:'currency',currency:DB.financeSettings?.currency||'EUR'}); }
function financeForTeam(teamId){ return DB.finance.filter(t=>!teamId || !t.teamId || t.teamId===teamId); }
function financeBalance(teamId){ return Number(DB.financeSettings?.startingCapital||0) + financeForTeam(teamId).filter(t=>t.status==='Gebucht').reduce((sum,t)=>sum+(t.type==='income'?1:-1)*Number(t.amount||0),0); }
function financeIncome(teamId){ return financeForTeam(teamId).filter(t=>t.type==='income'&&t.status==='Gebucht').reduce((sum,t)=>sum+Number(t.amount||0),0); }
function financeExpense(teamId){ return financeForTeam(teamId).filter(t=>t.type==='expense'&&t.status==='Gebucht').reduce((sum,t)=>sum+Number(t.amount||0),0); }
function supabaseConfig(){
  const saved=loadKey(KEYS.supabase, {url:'', anonKey:''});
  return {
    url:SUPABASE_CONFIG.url.trim() || saved.url || '',
    anonKey:SUPABASE_CONFIG.anonKey.trim() || saved.anonKey || ''
  };
}
function readSupabaseConfigFromUrl(){
  const params=new URLSearchParams(location.search), url=params.get('sb_url'), anonKey=params.get('sb_key');
  if(!url || !anonKey) return;
  saveKey(KEYS.supabase,{url,anonKey});
  history.replaceState(null,'',location.pathname+location.hash);
}
function publicShareUrl(){
  const config=supabaseConfig();
  if(!config.url || !config.anonKey) return '';
  return location.origin+location.pathname+'?sb_url='+encodeURIComponent(config.url)+'&sb_key='+encodeURIComponent(config.anonKey)+'#dashboard';
}
function appState(){ return {teams:DB.teams,drivers:DB.drivers,cases:DB.cases,transfers:DB.transfers,esportSetups:DB.esportSetups,marketRequests:DB.marketRequests,caseActivityLog:DB.caseActivityLog,deletedCaseLog:DB.deletedCaseLog}; }
function cloneState(state){ return state ? JSON.parse(JSON.stringify(state)) : null; }
function sameState(left,right){ return JSON.stringify(left)===JSON.stringify(right); }
function protectArchivedCases(state,remoteState){
  if(!state||!Array.isArray(state.cases)||!Array.isArray(remoteState?.cases)) return state;
  const protectedCases=new Map(remoteState.cases
    .filter(item=>item?.archiveWorkflow?.status==='archived'||item?.status==='Archiviert')
    .map(item=>[item.id,item]));
  const seen=new Set();
  const cases=state.cases.map(item=>{
    const committed=protectedCases.get(item?.id);
    if(!committed) return item;
    seen.add(item.id);
    return cloneState(committed);
  });
  protectedCases.forEach((item,id)=>{ if(!seen.has(id)) cases.push(cloneState(item)); });
  return {...state,cases};
}
function mergeState(base,local,remote){
  const mergeValue=(baseValue,localValue,remoteValue)=>{
    if(sameState(localValue,baseValue)) return cloneState(remoteValue);
    if(sameState(remoteValue,baseValue)||sameState(localValue,remoteValue)) return cloneState(localValue);
    if(localValue&&remoteValue&&typeof localValue==='object'&&typeof remoteValue==='object'&&!Array.isArray(localValue)&&!Array.isArray(remoteValue)){
      const merged={};
      const keys=new Set([...Object.keys(baseValue||{}),...Object.keys(localValue),...Object.keys(remoteValue)]);
      keys.forEach(key=>{
        const value=mergeValue(baseValue?.[key],localValue[key],remoteValue[key]);
        if(value!==undefined) merged[key]=value;
      });
      return merged;
    }
    if(Array.isArray(localValue)&&Array.isArray(remoteValue)){
      const hasIds=items=>items.every(item=>item&&typeof item==='object'&&!Array.isArray(item)&&item.id);
      if(hasIds(localValue)&&hasIds(remoteValue)){
        const byId=items=>new Map(items.map(item=>[item.id,item]));
        const baseItems=byId(Array.isArray(baseValue)?baseValue:[]);
        const localItems=byId(localValue), remoteItems=byId(remoteValue);
        const ids=new Set([...baseItems.keys(),...localItems.keys(),...remoteItems.keys()]);
        return [...ids].map(id=>{
          const value=mergeValue(baseItems.get(id),localItems.get(id),remoteItems.get(id));
          return value===undefined?null:value;
        }).filter(Boolean);
      }
      return [...new Map([...localValue,...remoteValue].map(value=>[JSON.stringify(value),value])).values()];
    }
    return cloneState(localValue);
  };
  if(!base) return mergeValue(undefined,local,remote)||{};
  const merged={};
  const keys=new Set([...Object.keys(base||{}),...Object.keys(local||{}),...Object.keys(remote||{})]);
  keys.forEach(key=>{ const value=mergeValue(base?.[key],local?.[key],remote?.[key]); if(value!==undefined) merged[key]=value; });
  return merged;
}
function applyRemoteState(state){
  if(!state || typeof state!=='object') return;
  Object.assign(DB,state);
  DB.teams=Array.isArray(DB.teams)?DB.teams:[];
  DB.drivers=Array.isArray(DB.drivers)?DB.drivers:[];
  DB.cases=Array.isArray(DB.cases)?DB.cases:[];
  DB.transfers=Array.isArray(DB.transfers)?DB.transfers:[];
  DB.finance=Array.isArray(DB.finance)?DB.finance:[];
  DB.esportSetups=Array.isArray(DB.esportSetups)?DB.esportSetups:[];
  DB.marketRequests=Array.isArray(DB.marketRequests)?DB.marketRequests:[];
  DB.escalations=Array.isArray(DB.escalations)?DB.escalations:[];
  DB.caseActivityLog=Array.isArray(DB.caseActivityLog)?DB.caseActivityLog:[];
  DB.deletedCaseLog=Array.isArray(DB.deletedCaseLog)?DB.deletedCaseLog:[];
  Object.keys(DB).forEach(key=>{ if(KEYS[key]) saveKey(KEYS[key],DB[key]); });
}
function stateRecordCount(state){ return ['drivers','cases','transfers','finance','marketRequests','escalations'].reduce((count,key)=>count+(Array.isArray(state?.[key])?state[key].length:0),0); }
async function syncAppState(){
  SUPABASE.lastSyncError=null;
  if(!SUPABASE.client || SUPABASE.applyingRemote) return;
  syncQueue=syncQueue.then(async()=>{
    if(!SUPABASE.client || SUPABASE.applyingRemote) return;
    const latest=await SUPABASE.client.from('zfc_app_state').select('state').eq('id',1).maybeSingle();
    if(latest.error) throw latest.error;
    const localState=appState();
    const nextState=latest.data?.state
      ? protectArchivedCases(mergeState(SUPABASE.baseState,localState,latest.data.state),latest.data.state)
      : localState;
    SUPABASE.applyingRemote=true;
    applyRemoteState(nextState);
    SUPABASE.applyingRemote=false;
    const result=await SUPABASE.client.rpc('zfc_merge_app_state',{incoming_state:nextState});
    if(result.error){ SUPABASE.status='Synchronisierung fehlgeschlagen'; SUPABASE.lastSyncError=result.error; console.warn('Supabase-State konnte nicht synchronisiert werden',result.error); }
    else { applyRemoteState(result.data||nextState); SUPABASE.baseState=cloneState(result.data||nextState); SUPABASE.lastSyncError=null; }
  }).catch(error=>{
    SUPABASE.applyingRemote=false;
    SUPABASE.status='Synchronisierung fehlgeschlagen';
    SUPABASE.lastSyncError=error;
    console.warn('Supabase-State konnte nicht synchronisiert werden',error);
  });
  return syncQueue;
}
function fromSupabaseTransaction(t){ return {id:t.id, season:t.season, teamId:t.team_id||'', race:t.race, date:t.transaction_date, type:t.type, category:t.category, description:t.description, amount:Number(t.amount||0), counterparty:t.counterparty, status:t.status, createdAt:t.created_at, updatedAt:t.updated_at}; }
function playLoginIntro(){
  const overlay=document.getElementById('loginIntro');
  if(!overlay) return Promise.resolve();
  overlay.hidden=false;
  overlay.classList.remove('is-booting');
  void overlay.offsetWidth;
  return new Promise(resolve=>{
    setTimeout(()=>{
      overlay.classList.add('is-booting');
      setTimeout(()=>{
        overlay.hidden=true;
        overlay.classList.remove('is-booting');
        resolve();
      },4000);
    },3600);
  });
}
function setSupabaseStatus(status){
  SUPABASE.status=status;
  const el=document.getElementById('sb_status');
  if(el) el.textContent=status;
}
function isExpiredJwtError(error){
  const text=String(error?.message||error||'');
  return /JWT expired|jwt expired|PGRST301/i.test(text);
}
async function ensureFreshSupabaseSession(){
  if(!SUPABASE.client) throw new Error('Keine aktive Supabase-Verbindung.');
  const authState=await SUPABASE.client.auth.getSession();
  if(authState.error) throw authState.error;
  let session=authState.data?.session;
  if(!session) return null;
  const expiresAt=Number(session.expires_at||0)*1000;
  if(expiresAt && expiresAt>Date.now()+60*1000) return session;
  const refreshed=await SUPABASE.client.auth.refreshSession();
  if(refreshed.error) throw new Error('Ihre Sitzung ist abgelaufen. Bitte melden Sie sich erneut an.');
  session=refreshed.data?.session||session;
  AUTH.session=session;
  return session;
}
async function keepSupabaseSessionAlive(){
  if(!SUPABASE.client||!AUTH.session) return;
  try{
    const refreshed=await SUPABASE.client.auth.refreshSession();
    if(refreshed.error) throw refreshed.error;
    if(refreshed.data?.session) AUTH.session=refreshed.data.session;
  }catch(error){
    if(isExpiredJwtError(error)){
      setSupabaseStatus('Sitzung abgelaufen · bitte erneut anmelden');
      showLogin('Ihre Sitzung ist abgelaufen. Bitte melden Sie sich erneut an.');
      await SUPABASE.client.auth.signOut();
    }else{
      console.warn('Supabase-Sitzung konnte nicht vorab erneuert werden',error);
    }
  }
}
function startSupabaseSessionKeepalive(){
  if(SUPABASE.sessionKeepaliveTimer) clearInterval(SUPABASE.sessionKeepaliveTimer);
  SUPABASE.sessionKeepaliveTimer=setInterval(keepSupabaseSessionAlive,10*60*1000);
  if(window.addEventListener){
    window.addEventListener('focus',keepSupabaseSessionAlive);
  }
  if(document.addEventListener){
    document.addEventListener('visibilitychange',()=>{
      if(document.visibilityState==='visible') keepSupabaseSessionAlive();
    });
  }
}
function stopSupabaseSessionKeepalive(){
  if(SUPABASE.sessionKeepaliveTimer){
    clearInterval(SUPABASE.sessionKeepaliveTimer);
    SUPABASE.sessionKeepaliveTimer=null;
  }
}
async function initSupabase(){
  const config = supabaseConfig();
  if(!config.url || !config.anonKey){
    setSupabaseStatus('Nicht konfiguriert');
    showLogin('Die Supabase-Verbindung ist nicht konfiguriert. Bitte Projekt-URL und Publishable-Key im Code prüfen.');
    return;
  }
  if(!window.supabase){
    setSupabaseStatus('Supabase-Client nicht geladen');
    showLogin('Der Supabase-Client konnte nicht geladen werden. Bitte Internetverbindung oder CDN-Freigabe prüfen.');
    return;
  }
  try{
    setSupabaseStatus('Verbinde …');
    if(SUPABASE.authSubscription) await SUPABASE.authSubscription.unsubscribe();
    if(SUPABASE.channel && SUPABASE.client) await SUPABASE.client.removeChannel(SUPABASE.channel);
    SUPABASE.client = window.supabase.createClient(config.url, config.anonKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
    });
    const session=await ensureFreshSupabaseSession();
    if(!session){ AUTH.session=null; AUTH.profile=null; AUTH.loginIntroRequested=false; Object.assign(HR,{profiles:[],staffRecords:[],reviews:[],training:[],activity:[],loaded:false,error:''}); showPublicHome(); return; }
    AUTH.session=session;
    const profileResult=await SUPABASE.client.from('zfc_user_profiles').select('id,email,display_name,position,access_tier,access_role').eq('id',AUTH.session.user.id).single();
    if(profileResult.error){
      if(profileResult.error.code==='PGRST116'){
        throw new Error('Das Supabase-Konto ist angemeldet, aber das Benutzerprofil fehlt. Bitte das Supabase-Schema aus supabase_schema.sql ausführen.');
      }
      throw profileResult.error;
    }
    AUTH.profile=profileResult.data;
    const [processDefinitions,documentTemplates,caseProcessRequests,databaseKBEntries,caseSubmissions]=await Promise.all([
      SUPABASE.client.from('zfc_process_definitions').select('*').order('created_at',{ascending:true}),
      SUPABASE.client.from('zfc_document_templates').select('*').order('created_at',{ascending:true}),
      SUPABASE.client.from('zfc_case_process_requests').select('*').order('created_at',{ascending:false}),
      SUPABASE.client.from('zfc_database_kb_entries').select('*').order('updated_at',{ascending:false}),
      SUPABASE.client.from('zfc_case_submissions').select('*').order('updated_at',{ascending:false})
    ]);
    for(const result of [processDefinitions,documentTemplates,caseProcessRequests,databaseKBEntries,caseSubmissions]) if(result.error) throw result.error;
    DB.processDefinitions=processDefinitions.data||[];
    DB.documentTemplates=documentTemplates.data||[];
    DB.caseProcessRequests=caseProcessRequests.data||[];
    DB.databaseKBEntries=databaseKBEntries.data||[];
    DB.caseSubmissions=caseSubmissions.data||[];
    syncDocumentTemplateTypes();
    TIER_CHAT={messages:[],loading:Number(AUTH.profile.access_tier)>=2,sending:false,error:'',connected:false};
    if(new URLSearchParams(location.search).get('flow')==='set-password') ROUTE={page:'set-password',id:null};
    document.getElementById('loginScreen').style.display='none';
    document.getElementById('publicHome').hidden=true;
    renderAccountBadge();
    const authListener=SUPABASE.client.auth.onAuthStateChange((event,session)=>{
      if(event==='TOKEN_REFRESHED'&&session){
        AUTH.session=session;
      }else if(event==='SIGNED_OUT'){
        stopSupabaseSessionKeepalive();
        AUTH.session=null; AUTH.profile=null; AUTH.loginIntroRequested=false;
        DB.vehicleDamageClaims=[];
        Object.assign(DAMAGE_CLAIMS,{loading:false,loaded:false,error:''});
        Object.assign(TEAM_PORTAL,{items:[],loading:false,loaded:false,error:'',claimOptions:[],claimsLoading:false,claimsError:'',claimsForTeamId:''});
        TIER_CHAT={messages:[],loading:false,sending:false,error:'',connected:false};
        CASE_FINANCIAL.loading.clear(); CASE_FINANCIAL.loaded.clear(); CASE_FINANCIAL.records.clear(); CASE_FINANCIAL.errors.clear();
        Object.assign(HR,{profiles:[],staffRecords:[],reviews:[],training:[],activity:[],loaded:false,loading:false,refreshQueued:false,error:'',editingReviewId:null,editingTrainingId:null});
        showPublicHome();
      }
    });
    SUPABASE.authSubscription=authListener.data.subscription;
    startSupabaseSessionKeepalive();
    const shared = await SUPABASE.client.from('zfc_app_state').select('state,updated_at').eq('id',1).maybeSingle();
    if(shared.error) throw shared.error;
    const remoteState=shared.data?.state;
    if(remoteState && Object.keys(remoteState).length){
      applyRemoteState(remoteState);
      SUPABASE.baseState=cloneState(remoteState);
    }else{
      await syncAppState();
      SUPABASE.baseState=cloneState(appState());
    }
    const tierEscalations=await SUPABASE.client.from('zfc_tier_escalations').select('id,target_tier,data,updated_at').order('updated_at',{ascending:false});
    if(tierEscalations.error) throw tierEscalations.error;
    DB.escalations=tierEscalations.data.map(row=>({...row.data,targetTier:row.target_tier}));
    saveKey(KEYS.escalations,DB.escalations);
    const settings = await SUPABASE.client.from('zfc_finance_settings').select('*').order('updated_at',{ascending:false}).limit(1).maybeSingle();
    if(settings.data){ DB.financeSettings={...DB.financeSettings,season:settings.data.season,startingCapital:Number(settings.data.starting_capital||0),currency:settings.data.currency||'EUR',discordWebhookUrl:settings.data.discord_webhook_url||'',caseWebhookUrl:settings.data.case_webhook_url||'',siteUrl:settings.data.site_url||DB.financeSettings.siteUrl}; persist.financeSettings(); }
    const transactions = await SUPABASE.client.from('zfc_finance_transactions').select('*').order('transaction_date',{ascending:false});
    if(!transactions.error) DB.finance = (transactions.data||[]).map(fromSupabaseTransaction);
    if(Number(AUTH.profile.access_tier)<3){
      DB.finance=[];
      DB.financeSettings={season:'2026',startingCapital:0,currency:'EUR',discordWebhookUrl:'',caseWebhookUrl:'',siteUrl:''};
      saveKey(KEYS.finance,DB.finance); saveKey(KEYS.financeSettings,DB.financeSettings);
    }
    SUPABASE.channel = SUPABASE.client.channel('zfc-racing-realtime')
      .on('postgres_changes',{event:'*',schema:'public',table:'zfc_app_state'}, payload=>{
        if(!payload.new?.state) return;
        const merged=protectArchivedCases(mergeState(SUPABASE.baseState,appState(),payload.new.state),payload.new.state);
        SUPABASE.applyingRemote=true; applyRemoteState(merged); SUPABASE.applyingRemote=false;
        SUPABASE.baseState=cloneState(merged);
        render();
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'zfc_finance_transactions'}, payload=>{
        const item=fromSupabaseTransaction(payload.new||payload.old);
        if(payload.eventType==='DELETE') DB.finance=DB.finance.filter(t=>t.id!==item.id);
        else { const index=DB.finance.findIndex(t=>t.id===item.id); if(index<0) DB.finance.push(item); else DB.finance[index]=item; }
        saveKey(KEYS.finance,DB.finance); if(ROUTE.page==='finance') render();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_finance_settings'}, payload=>{
        if(payload.new){ DB.financeSettings={...DB.financeSettings,season:payload.new.season,startingCapital:Number(payload.new.starting_capital||0),currency:payload.new.currency||'EUR',discordWebhookUrl:payload.new.discord_webhook_url||'',caseWebhookUrl:payload.new.case_webhook_url||'',siteUrl:payload.new.site_url||DB.financeSettings.siteUrl}; saveKey(KEYS.financeSettings,DB.financeSettings); if(ROUTE.page==='finance'||ROUTE.page==='manage') render(); }
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_tier_escalations'}, payload=>{
        const row=payload.new||payload.old;
        if(!row?.id) return;
        if(payload.eventType==='DELETE') DB.escalations=DB.escalations.filter(item=>item.id!==row.id);
        else { const item={...row.data,targetTier:row.target_tier}; const index=DB.escalations.findIndex(entry=>entry.id===row.id); if(index<0) DB.escalations.push(item); else DB.escalations[index]=item; }
        saveKey(KEYS.escalations,DB.escalations);
        if(ROUTE.page.startsWith('tier-office')||ROUTE.page==='escalations') render();
      }).on('postgres_changes',{event:'INSERT',schema:'public',table:'zfc_tier_chat_messages'}, payload=>{
        upsertTierChatMessage(payload.new);
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_hr_staff_records'},()=>{
        scheduleHRRefresh();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_hr_reviews'},()=>{
        scheduleHRRefresh();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_hr_training'},()=>{
        scheduleHRRefresh();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_process_definitions'},payload=>{
        upsertManagedRow(DB.processDefinitions,payload,'process_code');
        if(ROUTE.page==='process-catalog'||ROUTE.page==='process-management'||ROUTE.page==='database-kb'||ROUTE.page.startsWith('process-')) render();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_document_templates'},payload=>{
        upsertManagedRow(DB.documentTemplates,payload);
        syncDocumentTemplateTypes();
        if(['document-templates','document-create','caseform','database-kb'].includes(ROUTE.page)) render();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_case_process_requests'},payload=>{
        upsertManagedRow(DB.caseProcessRequests,payload);
        if(['caseform','case-processes','process-reviews','tier-office-t3'].includes(ROUTE.page)) render();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_database_kb_entries'},payload=>{
        upsertManagedRow(DB.databaseKBEntries,payload);
        if(ROUTE.page==='database-kb') render();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_case_submissions'},payload=>{
        upsertManagedRow(DB.caseSubmissions,payload);
        if(['caseform','case-review-center','tier-office-t3'].includes(ROUTE.page)) render();
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_vehicle_damage_claims'},payload=>{
        applyVehicleDamageClaimChange(payload);
      }).on('postgres_changes',{event:'*',schema:'public',table:'zfc_team_portal_items'},payload=>{
        applyTeamPortalItemChange(payload);
      }).subscribe((status)=>{
        if(status==='SUBSCRIBED'){
          TIER_CHAT.connected=true;
          setSupabaseStatus('Verbunden · Live-Sync aktiv');
          renderTierChatMessages();
        }
        else if(status==='CHANNEL_ERROR'){
          TIER_CHAT.connected=false;
          TIER_CHAT.error='Live-Verbindung fehlgeschlagen. Nachrichten senden ist weiterhin möglich.';
          setSupabaseStatus('Fehler: Realtime nicht aktiv');
          renderTierChatMessages();
        }
        else if(status==='TIMED_OUT'){
          TIER_CHAT.connected=false;
          TIER_CHAT.error='Live-Verbindung hat zu lange gebraucht. Bitte Verbindung prüfen.';
          setSupabaseStatus('Zeitüberschreitung beim Realtime-Start');
          renderTierChatMessages();
        }
      });
    if(Number(AUTH.profile.access_tier)>=2) await loadTierChatMessages();
    setSupabaseStatus('Verbunden · Synchronisierung läuft');
      if(AUTH.loginIntroRequested){
        AUTH.loginIntroRequested=false;
        await playLoginIntro();
      }
      document.getElementById('loadingScreen').style.display='none';
    document.getElementById('shell').style.display='flex';
    render();
  }catch(error){
    AUTH.loginIntroRequested=false;
    SUPABASE.client=null;
    setSupabaseStatus('Verbindung fehlgeschlagen');
    showLogin(error.message||'Supabase-Verbindung fehlgeschlagen.');
    console.warn('Supabase nicht verfügbar',error);
  }
}
function showLogin(message=''){
  document.getElementById('shell').style.display='none';
  document.getElementById('loadingScreen').style.display='none';
  document.getElementById('publicHome').hidden=true;
  document.getElementById('loginMessage').textContent=message;
  document.getElementById('loginScreen').style.display='grid';
}
function showPublicHome(){
  document.getElementById('shell').style.display='none';
  document.getElementById('loadingScreen').style.display='none';
  document.getElementById('loginScreen').style.display='none';
  document.getElementById('publicHome').hidden=false;
  document.getElementById('knowledgePortal').hidden=true;
  document.body.dataset.page='public';
}
function openLogin(){
  document.getElementById('loginMessage').textContent='';
  showLogin();
}
async function handleLogin(){
  const config=supabaseConfig();
  if(!config.url||!config.anonKey){ showLogin('Die Supabase-Projektkonfiguration fehlt im Code.'); return; }
  if(!window.supabase){ showLogin('Der Supabase-Client konnte nicht geladen werden. Bitte Internetverbindung oder CDN-Freigabe prüfen.'); return; }
  const button=document.querySelector('#loginScreen button[type="submit"]');
  if(button) button.disabled=true;
  try{
    const client=window.supabase.createClient(config.url,config.anonKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
    });
    const result=await client.auth.signInWithPassword({email:document.getElementById('loginEmail').value.trim(),password:document.getElementById('loginPassword').value});
    if(result.error) throw result.error;
    AUTH.loginIntroRequested=true;
    SUPABASE.client=client;
    await initSupabase();
  }catch(error){
    showLogin(error.message||'Die Anmeldung ist fehlgeschlagen.');
    console.warn('Supabase-Anmeldung fehlgeschlagen',error);
  }finally{
    if(button) button.disabled=false;
  }
}
async function logout(){
  stopSupabaseSessionKeepalive();
  if(SUPABASE.client) await SUPABASE.client.auth.signOut();
}
function renderAccountBadge(){
  const badge=document.getElementById('accountBadge'); if(!badge||!AUTH.profile) return;
  const tierLabel=AUTH.profile.access_role==='tier3_manager'?'Tier 3 Manager':`Tier ${Number(AUTH.profile.access_tier)}`;
  badge.innerHTML=`<strong>${esc(AUTH.profile.display_name||AUTH.profile.email)}</strong><span>${esc(AUTH.profile.position||'Position offen')}</span><br><span class="account-tier">${esc(tierLabel)}</span><br><button class="btn account-session-action" type="button" aria-label="Abmelden" onclick="logout()">Abmelden</button>`;
}
async function syncFinanceTransaction(t){
  if(!SUPABASE.client) return;
  await SUPABASE.client.from('zfc_finance_transactions').upsert({id:t.id,season:t.season,team_id:t.teamId||null,race:t.race,transaction_date:t.date,type:t.type,category:t.category,description:t.description,amount:t.amount,counterparty:t.counterparty,status:t.status,updated_at:new Date().toISOString()});
}
async function sendFinanceDiscordNotification(transaction){
  const t=typeof transaction==='string'?DB.finance.find(item=>item.id===transaction):transaction;
  if(!t) return;
  const webhook=DB.financeSettings?.discordWebhookUrl, siteUrl=DB.financeSettings?.siteUrl||location.href.split('#')[0];
  if(!webhook || t.type!=='expense') return;
  const paymentUrl=siteUrl+'#finance-pay/'+encodeURIComponent(t.id);
  const team=teamById(t.teamId)?.name||'Liga gesamt';
  const invoiceEmbed={
    title:'RECHNUNG · ZAHLUNGSFREIGABE',
    description:'Eine neue Rennsport-Ausgabe wurde zur Prüfung und Zahlung eingereicht.',
    color:13209898,
    fields:[
      {name:'Betrag',value:`**${financeAmount(t.amount)}**`,inline:true},
      {name:'Status',value:t.status||'Geplant',inline:true},
      {name:'Team',value:team,inline:true},
      {name:'Rennen / Event',value:t.race||'—',inline:true},
      {name:'Kategorie',value:t.category||'Sonstiges',inline:true},
      {name:'Empfänger',value:t.counterparty||'—',inline:true},
      {name:'Leistungsbeschreibung',value:t.description||'Keine Beschreibung hinterlegt.',inline:false}
    ],
    footer:{text:'ZFC Racing Finance · Interne Zahlungsfreigabe'},
    timestamp:new Date().toISOString()
  };
  try{ const response=await fetch(webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'ZFC Racing Finance',content:'**Neue Rechnung zur Freigabe**',embeds:[invoiceEmbed],components:[{type:1,components:[{type:2,style:5,label:'Jetzt bezahlen',url:paymentUrl}]}]})}); if(!response.ok) throw new Error('HTTP '+response.status); alert('Rechnung wurde an Discord gesendet.'); }
  catch(error){ console.warn('Discord-Finanznachricht fehlgeschlagen',error); alert('Rechnung konnte nicht an Discord gesendet werden.'); }
}
async function sendCaseDiscordNotification(id){
  const c=DB.cases.find(item=>item.id===id), webhook=DB.financeSettings?.caseWebhookUrl;
  if(!c || !webhook){ alert('Bitte zuerst einen Discord-Webhook in Verwaltung → Integrationen speichern.'); return; }
  const team=teamById(c.teamInvolved), driver=driverById(c.driverInvolved);
  const sanction=`${c.decision||'Keine Entscheidung hinterlegt'}${c.penaltyPoints?`\n**Strafpunkte: ${c.penaltyPoints} / 12**`:''}${c.licenseStatusAfter?`\nLizenzstatus: ${c.licenseStatusAfter}`:''}`;
  const caseEmbed={
    title:`STEWARDS DECISION · ${c.stw||'AKTE'}`,
    description:'Offizielle Zusammenfassung einer Entscheidung der ZFC Racing Stewards.',
    color:c.status==='Entschieden'?13111342:14408667,
    fields:[
      {name:'EVENT / SESSION',value:`${c.event||'—'} · ${c.sessionType||'—'}`,inline:true},
      {name:'STATUS',value:c.status||'—',inline:true},
      {name:'RUNDE / ZEITPUNKT',value:c.incidentLap||'—',inline:true},
      {name:'BETROFFENES TEAM',value:team?.name||'—',inline:true},
      {name:'BETROFFENER FAHRER',value:`${driverName(driver)}${driver?.number?` (#${driver.number})`:''}`,inline:true},
      {name:'MELDUNG DURCH',value:c.reportedBy||'—',inline:true},
      {name:'SACHVERHALT',value:c.description||'Keine Beschreibung hinterlegt.',inline:false},
      {name:'REGELVERSTOSS',value:c.regulationBreach||'Kein Artikel angegeben.',inline:false},
      {name:'ENTSCHEIDUNG / STRAFE',value:sanction,inline:false},
      {name:'BEGRÜNDUNG',value:c.decisionDetail||'Keine Begründung hinterlegt.',inline:false},
      {name:'BEWEISMITTEL',value:c.evidenceLink||'Keine Beweismittel verlinkt.',inline:false}
    ],
    footer:{text:'ZFC Racing Stewards · Offizielle Aktenmitteilung'},
    timestamp:new Date().toISOString()
  };
  try{ const response=await fetch(webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'ZFC Racing Stewards',content:`**Steward-Akte ${c.stw||''} · Entscheidung veröffentlicht**`,embeds:[caseEmbed]})}); if(!response.ok) throw new Error('HTTP '+response.status); alert('Steward-Akte wurde an Discord gesendet.'); }
  catch(error){ alert('Die Steward-Akte konnte nicht an Discord gesendet werden.'); }
}

/* ---------- lookups ---------- */
function teamById(id){ return DB.teams.find(t=>t.id===id); }
function driverById(id){ return DB.drivers.find(d=>d.id===id); }
function driverName(d){ return d? (d.firstName+' '+d.lastName).trim() : '—'; }
function divisionBadge(d){
  const division=String(d?.division||'').trim();
  const match=division.match(/^(?:Division\s*)?([123])$/i);
  const code=match?`D${match[1]}`:'—';
  return `<span class="division-badge ${match?`d${match[1]}`:'unknown'}" title="${esc(division||'Keine Division')}" aria-label="${esc(division||'Keine Division')}">${code}</span>`;
}
function teamOptions(selected, includeNone, includeFreeDriver){
  let html = includeNone? `<option value="">— keine Angabe —</option>`:'';
  if(includeFreeDriver) html = `<option value="" ${selected?'':'selected'}>Free Driver — kein Team</option>` + html;
  DB.teams.forEach(t=> html += `<option value="${t.id}" ${t.id===selected?'selected':''}>${esc(t.name)}</option>`);
  return html;
}
function driverOptionsForTeam(teamId, selected, includeNone){
  let list = DB.drivers.filter(d=> !teamId || d.teamId===teamId);
  let html = includeNone!==false? `<option value="">— keine Angabe —</option>`:'';
  list.forEach(d=> html += `<option value="${d.id}" ${d.id===selected?'selected':''}>${esc(driverName(d))} ${d.number?('#'+esc(d.number)):''}</option>`);
  if(list.length===0) html += `<option value="" disabled>Keine Fahrer in diesem Team erfasst</option>`;
  return html;
}
function selectOptions(arr, selected){
  return arr.map(v=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(v)}</option>`).join('');
}
function casesForDriver(driverId){
  return DB.cases.filter(c=>c.driverInvolved===driverId || c.driverAffected===driverId)
    .sort((a,b)=> (b.createdAt||0)-(a.createdAt||0));
}
function decidedCasesForDriver(driverId){
  return DB.cases.filter(c=>c.driverInvolved===driverId && (c.status==='Entschieden'||c.status==='Archiviert'));
}
function driverPenaltyPoints(driverId){
  return decidedCasesForDriver(driverId).reduce((sum,c)=> sum + (parseInt(c.penaltyPoints)||0), 0);
}
function transfersForDriver(driverId){
  return DB.transfers.filter(t=>t.driverId===driverId).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
}
function nextStw(){
  const used = new Set(DB.cases.map(c=>String(c.stw||'').toUpperCase()));
  let number = 0;
  do{ number = Math.floor(100000 + Math.random()*900000); }while(used.has(`STW-${number}`));
  return `STW-${number}`;
}
function nextLicenseNo(){
  const used=new Set(DB.drivers.map(driver=>String(driver.licenseNo||'')));
  if(used.size>=9000) throw new Error('Alle vierstelligen Lizenznummern sind vergeben.');
  const values=new Uint16Array(1);
  let candidate='';
  do{
    crypto.getRandomValues(values);
    candidate=String(1000+(values[0]%9000));
  }while(used.has(candidate));
  return candidate;
}
function statusTagClass(s){
  return {Neu:'open',Offen:'open','In Untersuchung':'invest',Entschieden:'decided',Archiviert:'archived',
    'Noch nicht vorgelegt':'open','Tier-2-Prüfung ausstehend':'invest','Tier-3-Prüfung ausstehend':'invest',
    'CEO-Entscheidung ausstehend':'invest','Zur Ergänzung zurückgegeben':'open','Zur Archivierung eingereicht':'invest',
    'Freigegeben':'decided','Abgelehnt':'archived'}[s] || 'archived';
}
function caseDisplayStatus(c){
  if(c?.archiveWorkflow?.status==='submitted') return 'Zur Archivierung eingereicht';
  if(c?.archiveWorkflow?.status==='archived'||c?.status==='Archiviert') return 'Archiviert';
  return c?.processWorkflow?.approvalStatus||c?.status||'Neu';
}
function caseIsInArchive(c){
  return ['submitted','archived'].includes(c?.archiveWorkflow?.status)||c?.status==='Archiviert';
}
function licenseTagClass(s){
  return {'Aktiv':'active','Ausgesetzt':'suspended','Entzogen':'revoked','Nicht ausgestellt':'none'}[s] || 'none';
}

/* ============================= REGELWERK ============================= */
const RULEBOOK_SECTIONS = [
  {title:'Zweck und Geltungsbereich', text:'Das Reglement gilt für alle Fahrer, Teams und Sessions der CFC Esport Division. Es ist der verbindliche Bewertungsrahmen für die Stewards und gilt vom Erlöschen der Lichter bis zum offiziellen Ende der Rennsession.', points:['Nicht ausdrücklich geregelte Situationen werden nach Fairness, Kontrolle, Vermeidbarkeit und den Auswirkungen des Vorfalls bewertet.','Anweisungen der Rennleitung und der Stewards sind während der Session zu befolgen.']},
  {title:'Grundsatz des fairen Racing', text:'Racing muss kontrolliert, vorhersehbar und respektvoll bleiben. Jeder Fahrer trägt Verantwortung für sein Fahrzeug und muss die möglichen Folgen seines Manövers berücksichtigen.', points:['Absicht, Kontrolle, Vermeidbarkeit und Konsequenz werden gemeinsam bewertet.','Ein entstandener Schaden allein entscheidet nicht über die Schuldfrage.']},
  {title:'Strafsystem', text:'Das Strafsystem verbindet Strafpunkte mit Rennstrafen. Die konkrete Sanktion richtet sich nach Schwere, Auswirkung und Wiederholung des Verstoßes.', points:['3.1 Strafpunkte: Punkte werden nach Schwere und Verantwortung vergeben und können sich bis zur Lizenzprüfung summieren.','3.2 Mögliche Rennstrafen: Verwarnung, Zeitstrafe, Positionsverlust, Durchfahrtsstrafe, Stop-and-Go, Ausschluss oder Sperre.','3.3 Erschwerende und mildernde Faktoren: Absicht, Wiederholung, fehlende Kooperation und großer Schaden erschweren; sofortige Rückgabe eines Vorteils, Entschuldigung und besondere Umstände können mildern.']},
  {title:'Rennstart', text:'Beim Start muss jeder Fahrer seine Linie, Geschwindigkeit und den verfügbaren Raum kontrollieren. Die erste Phase des Rennens wird besonders aufmerksam bewertet.', points:['4.1 Verhalten beim Erlöschen der Lichter: Kein Frühstart, kein unkontrolliertes Beschleunigen und kein Spurwechsel in ein bereits belegtes Fahrzeug.','Der Fahrer muss innerhalb der Startposition und der vorgegebenen Startprozedur bleiben.']},
  {title:'Turn 1 und erste Rennphase', text:'In der ersten Kurve und den ersten Rennmomenten gelten erhöhte Anforderungen an Übersicht und Zurückhaltung.', points:['Späte, unrealistische Angriffe aus großer Distanz sind zu vermeiden.','Bei dichtem Verkehr muss jeder Fahrer mit eingeschränktem Raum und wechselnden Linien rechnen.','Ein vermeidbarer Unfall in der ersten Rennphase wird nicht pauschal als Rennunfall gewertet.']},
  {title:'Überholmanöver', text:'Ein Überholmanöver muss kontrolliert und realistisch eingeleitet werden. Der angreifende Fahrer trägt grundsätzlich die Verantwortung für den Angriff.', points:['6.1 Verantwortung des angreifenden Fahrers: Kein unkontrolliertes Hineinstürzen, kein erzwungener Kontakt und kein Verdrängen von der Strecke.','6.2 Anspruch auf Racing Space: Eine ausreichende, kontrollierte Überlappung kann Anspruch auf angemessenen Raum begründen; eine minimale Überlappung reicht nicht automatisch.','6.3 Divebomb-Manöver: Spätes Bremsen ist erlaubt, wird aber regelwidrig, wenn die Kurve nicht kontrolliert fahrbar ist oder nur durch Kontakt bzw. Abkürzen gehalten werden kann.','Strafrahmen laut PDF: je nach Folge von keiner Strafe bis 2–10 Strafpunkte und 3–30 Sekunden.']},
  {title:'Verteidigung der Position', text:'Position darf verteidigt werden, solange die Verteidigung kontrolliert, vorhersehbar und sportlich bleibt.', points:['Verboten sind abruptes Wechseln, mehrfaches Blockieren, bewusstes Zudrücken und Herüberziehen in ein überlappendes Fahrzeug.','Eine defensive Linie ist erlaubt, darf einen bestehenden Zweikampf aber nicht unkontrollierbar machen.','Strafrahmen: 1–8 Strafpunkte sowie Verwarnung oder 3–20 Sekunden, abhängig von Kontakt und Unfallfolge.']},
  {title:'Abruptes Richtungswechseln', text:'Die Fahrtrichtung darf bei einem Fahrzeug in unmittelbarer Nähe nicht plötzlich oder unvorhersehbar geändert werden.', points:['Brake Moves, Reaktionsmoves, Last-Second-Moves und absichtliche Swerve-Bewegungen werden besonders streng bewertet.','Erst bremsen und dann abrupt die Spur wechseln, wodurch ein Nachfolger gefährdet wird, ist verboten.','Strafrahmen: 2–10 Strafpunkte sowie mögliche Zeitstrafe.']},
  {title:'Racing Space und Abräumen', text:'Nebeneinander fahrende Fahrzeuge müssen die Existenz des jeweils anderen berücksichtigen. Ein Fahrer darf einen legitimen Platzanspruch nicht durch seitliches Schließen beseitigen.', points:['Abdrängen kann durch seitlichen Kontakt, schrittweises Schließen oder bewusstes Hinaustragen über die Außenlinie entstehen.','Nicht jeder Außenlinienkontakt ist automatisch ein Verstoß; entscheidend sind Raum, Vermeidbarkeit und Kontrolle.','Strafrahmen: 2–10 Strafpunkte sowie Verwarnung oder 3–30 Sekunden.']},
  {title:'Verlassen der Strecke und Vorteilserlangung', text:'Die Strecke wird durch ihre Begrenzungen definiert. Das absichtliche Verlassen zur Erlangung eines Vorteils ist verboten.', points:['Verboten sind Abkürzen, Überholen, das Vollenden eines Angriffs oder das Behalten eines Vorteils nach einem Ausweichmanöver.','Ein dauerhaft erzielter Vorteil muss unverzüglich zurückgegeben werden.','Bewertet werden unter anderem Position, Zeitgewinn, Beschleunigung und der Abschluss des Überholmanövers.']},
  {title:'Unfairer Vorteil nach einem Kontakt', text:'Wer nach einem Kontakt einen Vorteil erhält, muss diesen fair und zeitnah zurückgeben, sofern die Rennleitung nichts anderes anweist.', points:['Der Vorteil ist anhand von Position, Zeit und Einfluss auf den weiteren Zweikampf zu bestimmen.','Eine verspätete oder unvollständige Rückgabe kann als zusätzlicher Verstoß gewertet werden.']},
  {title:'Verursachen von Kollisionen', text:'Kollisionen werden nach primärer Verantwortung, Kontrolle, Vermeidbarkeit und den tatsächlichen Auswirkungen beurteilt.', points:['Ein Kontakt ist nicht automatisch strafbar. Entscheidend ist, ob das verursachende Manöver kontrollierbar und vermeidbar war.','Die Stewards unterscheiden zwischen Rennunfall, leichtem Kontakt, vermeidbarer Kollision und schwerem Unfall.','Die Strafe richtet sich nach Schaden, Positionsverlust, Zeitverlust und Gefährdung.']},
  {title:'Auffahrunfälle', text:'Der auffahrende Fahrer muss ausreichend Abstand und Kontrolle halten. Die Verantwortung wird jedoch anhand der konkreten Situation geprüft.', points:['Bremsen, Linienwahl, Sicht, Geschwindigkeitsdifferenz und ein möglicher vorheriger Fehler des Vordermanns sind zu berücksichtigen.','Ein unerwartetes, regelwidriges Bremsen kann die Verantwortung mindern oder verlagern.']},
  {title:'Bremsen und Brake Checking', text:'Jeder Fahrer muss vorhersehbar bremsen. Absichtliches oder unnötiges Herbeiführen einer Auffahrgefahr ist verboten.', points:['14. Bremsen und Brake Checking: Kein absichtliches Verzögern an unerwarteter Stelle und kein provozierendes Bremsen im Zweikampf.','Normales, situationsbedingtes Bremsen bleibt erlaubt, wenn es kontrolliert und nachvollziehbar ist.']},
  {title:'Spin, Dreher und Kontrollverlust', text:'Ein Dreher oder Kontrollverlust ist zunächst ein Fahrfehler, kann aber bei mangelnder Reaktion oder Gefährdung anderer strafbar werden.', points:['Nach einem Dreher muss der Fahrer die Strecke sichern, bremsen und den Verkehr abwarten.','Bewertet werden Ursache, Rückkehr, Gefährdung und eine mögliche Kettenreaktion.']},
  {title:'Rückkehr auf die Strecke', text:'Die Rückkehr auf die Strecke darf keinen bereits fahrenden Teilnehmer gefährden oder benachteiligen.', points:['Vor der Rückkehr ist der Verkehr zu prüfen; nötigenfalls muss gewartet werden.','Ein Fahrer darf keinen Vorteil aus einer unsicheren Rückkehr behalten.','Kontakt oder Behinderung bei der Rückkehr kann als vermeidbare Kollision bewertet werden.']},
  {title:'Zurückfahren und Gegen die Fahrtrichtung', text:'Nach einem Ausritt oder Dreher ist das Zurückfahren auf die Strecke nur sicher und in Fahrtrichtung zulässig.', points:['17. Zurückfahren und gegen die Fahrtrichtung: Wenden auf der Ideallinie, Rückwärtsfahren in den Verkehr und Fahren entgegen der Rennrichtung sind verboten.','Bei Gefahr ist die sichere Position abzuwarten oder die Session-Anweisung zu befolgen.']},
  {title:'Lag, Desynchronisation und technische Probleme', text:'Technische Probleme und Netzwerklag werden berücksichtigt, entbinden aber nicht automatisch von der Verantwortung für ein gefährliches Manöver.', points:['18. Lag, Desynchronisation und technische Probleme: Beweislage, Wiederholbarkeit und Sichtbarkeit des Problems sind zu prüfen.','Bei unklarer Ursache wird nicht spekuliert; relevante Replays und Aufzeichnungen sind heranzuziehen.']},
  {title:'Mehrfachkollisionen', text:'Bei Kettenreaktionen wird der Ablauf chronologisch aufgeteilt. Die Verantwortung jedes beteiligten Fahrers wird getrennt bewertet.', points:['Der erste auslösende Kontakt ist vom späteren Folgekontakt zu unterscheiden.','Mitverantwortung, Ausweichmöglichkeiten und Reaktionszeit aller Beteiligten sind zu dokumentieren.']},
  {title:'Gefährliches Fahren', text:'Gefährliches Fahren umfasst Handlungen, die andere Teilnehmer ohne sportlich vertretbaren Grund einem erheblichen Risiko aussetzen.', points:['Dazu zählen unkontrollierte Manöver, bewusste Gefährdung, gefährliche Rückkehr und Ignorieren von Warnungen.','Die Sanktion kann bei hoher Gefährdung über eine normale Zeitstrafe hinausgehen.']},
  {title:'Absichtliche Kollisionen', text:'Absichtliche Kollisionen widersprechen dem Grundsatz des fairen Racing und gehören zu den schwersten Verstößen.', points:['Indizien sind unter anderem Lenkeingabe, Geschwindigkeit, Wiederholung, Vorgeschichte und fehlende plausible Rennursache.','Mögliche Folgen sind hohe Strafpunkte, Ausschluss, Rennsperre oder Lizenzmaßnahmen.']},
  {title:'Unsportliches Verhalten auf der Strecke', text:'Unsportliches Verhalten liegt vor, wenn ein Fahrer bewusst versucht, das sportliche Ergebnis außerhalb eines fairen Zweikampfs zu beeinflussen.', points:['Dazu zählen Provokation, absichtliches Blockieren, Ausnutzen von Regeln ohne sportliche Grundlage und Missachtung von Anweisungen.','Die Stewards bewerten Absicht, Wirkung und Wiederholung.']},
  {title:'Fahren unter Schaden', text:'Ein beschädigtes Fahrzeug darf nicht weitergeführt werden, wenn dadurch andere Teilnehmer gefährdet oder die Strecke verschmutzt wird.', points:['Der Fahrer muss Geschwindigkeit und Linie anpassen und bei erheblicher Gefahr die sichere Rückkehr bzw. Aufgabe wählen.','Schaden am eigenen Fahrzeug reduziert nicht die Verantwortung für Folgeschäden.']},
  {title:'Lapping und Überrundungen', text:'Überrundete Fahrer müssen den Rennführenden vorhersehbar und sicher passieren lassen, ohne den eigenen Kampf unnötig aufzugeben.', points:['24. Lapping und Überrundungen: Kein Verteidigen gegen ein deutlich schnelleres Fahrzeug, kein überraschendes Blockieren und kein gefährliches Zurücküberholen.','Der Überrundende trägt weiterhin Verantwortung für ein kontrolliertes Vorbeifahren.']},
  {title:'Punkte- und Zeitstrafen bei Wiederholungstätern', text:'Wiederholte gleichartige oder allgemein unsportliche Verstöße können zu einer erhöhten Sanktion führen.', points:['25. Punkte- und Zeitstrafen bei Wiederholungstätern: Vorherige Entscheidungen und die aktuelle Schwere werden gemeinsam betrachtet.','Ein Wiederholungstäter erhält nicht automatisch die Höchststrafe; die Entscheidung muss begründet und verhältnismäßig bleiben.']},
  {title:'Beweislage und Beurteilung durch die Stewards', text:'Entscheidungen stützen sich auf nachvollziehbare Beweise. Die Stewards trennen Beobachtung, Aussage und Schlussfolgerung.', points:['26. Beweislage und Beurteilung durch die Stewards: Replay, Onboard, Außenkamera, Telemetrie, Meldungen und Aussagen können herangezogen werden.','Unvollständige oder widersprüchliche Beweise sind kenntlich zu machen; Zweifel werden nicht durch Vermutungen ersetzt.']},
  {title:'Entscheidungsgrundsätze für Stewards', text:'Jede Entscheidung beantwortet die folgenden Fragen in derselben Reihenfolge, damit Fälle konsistent und überprüfbar bleiben.', points:['1. Was ist konkret passiert? 2. Welche Fahrzeuge waren beteiligt? 3. Wer hatte wann die Kontrolle?','4. Bestand ausreichende Überlappung? 5. Bestand Anspruch auf Racing Space? 6. War der Kontakt vermeidbar?','7. Wer trägt die primäre Verantwortung? 8. Gab es mitverantwortliche Faktoren? 9. Welche Auswirkungen hatte der Vorfall?','10. Wurde ein Vorteil erlangt? 11. Wurde er freiwillig zurückgegeben? 12. Gibt es erschwerende oder mildernde Faktoren? 13. Liegt ein vergleichbarer früherer Verstoß vor?']},
  {title:'Empfohlenes Format einer Steward-Entscheidung', text:'Eine Entscheidung soll sachlich, kurz nachvollziehbar und für alle Beteiligten verständlich dokumentiert werden.', points:['28. Empfohlenes Format: Beteiligte und Vorfall, relevante Regel, Beweismittel, Würdigung, Entscheidung, Strafe und Begründung.','Die Akte muss die verantwortlichen Stewards, den Status und gegebenenfalls Strafpunkte sowie Lizenzfolgen enthalten.','Die Begründung soll erklären, warum der konkrete Strafrahmen gewählt wurde.']},
  {title:'Schlussbestimmung', text:'Das Reglement bildet den verbindlichen Rahmen für die CFC Esport Division. Die Stewards entscheiden innerhalb dieses Rahmens fair, konsistent und verhältnismäßig.', points:['29. Schlussbestimmung: Die sportliche Integrität der Liga steht über Einzelinteressen.','Änderungen und Auslegungen sind transparent zu dokumentieren und für kommende Entscheidungen verfügbar zu machen.']}
];
let RULEBOOK_TAB = 0;
function setRulebookTab(index){ RULEBOOK_TAB=index; render(); }
function pageRulebook(){
  const section=RULEBOOK_SECTIONS[RULEBOOK_TAB]||RULEBOOK_SECTIONS[0];
  return `<div class="pagehead"><div><div class="eyebrow">CFC Esport Division · Originalreglement</div><h1>Sportregelwerk</h1></div><div class="actions"><a class="btn gold" href="CFC%20ESPORT%20DIVISION.pdf" target="_blank" rel="noopener">Original-PDF öffnen</a><button class="btn" onclick="window.print()">Regelwerk drucken</button></div></div>
  <div class="panel"><div class="rulebook-meta"><span class="tag decided">Verbindlicher Rahmen</span><span class="tag">29 Kapitel</span><span class="rulebook-source">Quelle: CFC ESPORT DIVISION.pdf</span></div><p style="margin:0;color:var(--grey);font-size:13.5px;">Wähle links einen Punkt des Reglements. Die Kapitel sind als Arbeitsgrundlage für Fahrer, Teams und Stewards gegliedert.</p></div>
  <div class="rulebook-layout"><nav class="rulebook-tabs" aria-label="Regelwerk-Kapitel">${RULEBOOK_SECTIONS.map((item,index)=>`<button class="rulebook-tab ${index===RULEBOOK_TAB?'active':''}" onclick="setRulebookTab(${index})"><span class="rule-number">${String(index+1).padStart(2,'0')}</span><span>${esc(item.title)}</span></button>`).join('')}</nav>
    <article class="panel rulebook-copy"><div class="eyebrow" style="margin:0 0 7px;">Kapitel ${String(RULEBOOK_TAB+1).padStart(2,'0')} / 29</div><h2 style="font-size:22px;color:var(--white);text-transform:none;letter-spacing:.3px;margin-bottom:16px;"><b>${esc(section.title)}</b></h2><p>${esc(section.text)}</p><div class="sectiontitle">Regel- und Bewertungsgrundlagen</div><ul>${section.points.map(point=>`<li>${esc(point)}</li>`).join('')}</ul><div class="panel" style="margin:22px 0 0;background:var(--black-3);"><h2>Für die Aktenführung</h2><p style="margin:0;color:var(--grey);">Verknüpfe bei einem Vorfall die passende Regelstelle im Feld „Klarer Regelverstoß“ der Steward-Akte und dokumentiere Beweise, Auswirkungen und die Begründung der Entscheidung.</p></div></article>
  </div>`;
}

/* ============================= PROZESSKATALOG & VORGANGSANLAGE ============================= */
const PROCESS_CATALOG = [
  {group:'discipline',name:'Disziplin, Prüfung & Eskalierung'},
  {group:'race',name:'Rennorganisation & Race Control'},
  {group:'admin',name:'Verwaltung & Archiv'},
  {group:'finance',name:'Finanzen'},
  {group:'esport',name:'CFC Esport'}
].map(category=>({...category,processes:[]}));
const PROCESS_FORM_FIELDS={
  discipline:[
    {name:'subject',label:'Betroffene Person / Fahrer',placeholder:'Name oder Fahrer-ID'},
    {name:'team',label:'Team',placeholder:'Betroffenes Team'},
    {name:'incident',label:'Vorwurf / Prüfgegenstand',placeholder:'Was soll geprüft werden?'},
    {name:'rule',label:'Regelartikel / Prüfauftrag',placeholder:'z. B. Art. 04 Abs. 2'},
    {name:'evidence',label:'Beweismittel und Fundstelle',placeholder:'Replay, Chat, Link oder Dokument'},
    {name:'response',label:'Anhörung / Stellungnahme',placeholder:'Anhörungsstand oder offene Fragen'},
    {name:'relatedCase',label:'Verknüpfte Aktennummer',placeholder:'Optional'}
  ],
  race:[
    {name:'event',label:'Rennen / Veranstaltung',placeholder:'GP oder Eventname'},
    {name:'session',label:'Session / Rennphase',placeholder:'Rennen, Qualifying, Lobby, Briefing'},
    {name:'participants',label:'Teilnehmer / Teams',placeholder:'Betroffene Fahrer, Teams oder Verantwortliche'},
    {name:'time',label:'Runde / Zeitpunkt / Frist',placeholder:'Runde, Uhrzeit oder Termin'},
    {name:'technical',label:'Vorfall / Rennablauf',placeholder:'Restart, Lobby-Problem, Ergebnisabweichung etc.'},
    {name:'evidence',label:'Protokoll / Beweismittel',placeholder:'Replay-, Lobby- oder Ergebnislink'},
    {name:'action',label:'Benötigte Maßnahme',placeholder:'Startfreigabe, Prüfung, Korrektur etc.'}
  ],
  admin:[
    {name:'reference',label:'Referenz / verbundene Akte',placeholder:'Aktennummer, Artikel oder Auftrag'},
    {name:'owner',label:'Zuständige Abteilung / Person',placeholder:'Verantwortliche Stelle'},
    {name:'reason',label:'Anlass und Begründung',placeholder:'Warum ist der Vorgang erforderlich?'},
    {name:'documents',label:'Pflichtunterlagen / Ablageort',placeholder:'Unterlagen, Links oder Ablage'},
    {name:'approval',label:'Erforderliche Freigabe',placeholder:'Freigabe durch wen und bis wann?'},
    {name:'outcome',label:'Erwarteter Abschluss / Ergebnis',placeholder:'Welche Entscheidung oder Ablage wird benötigt?'}
  ],
  finance:[
    {name:'counterparty',label:'Empfänger / Vertragspartner',placeholder:'Name des Zahlungsempfängers'},
    {name:'amount',label:'Betrag und Währung',placeholder:'z. B. 250,00 EUR'},
    {name:'financeType',label:'Finanzkategorie',placeholder:'Rechnung, Sponsoring, Erstattung etc.'},
    {name:'season',label:'Saison / Kostenstelle',placeholder:'Saison oder zugehöriges Team'},
    {name:'receipt',label:'Beleg / Vertragsreferenz',placeholder:'Link oder Belegnummer'},
    {name:'approval',label:'Freigabe / Zahlungsfrist',placeholder:'Freigabeebene und Termin'}
  ],
  esport:[
    {name:'team',label:'Team / Fahrer',placeholder:'Team und betroffene Person'},
    {name:'season',label:'Saison / Zeitraum',placeholder:'Saison, Review-Zeitraum oder Termin'},
    {name:'platform',label:'Plattform / Strecke',placeholder:'Plattform, Strecke oder Spiel'},
    {name:'goal',label:'Ziel / gewünschte Änderung',placeholder:'Was soll angelegt, geprüft oder angepasst werden?'},
    {name:'evidence',label:'Analyse / Nachweis',placeholder:'Setup, Telemetrie, Ergebnis oder Link'},
    {name:'action',label:'Vereinbarte nächste Schritte',placeholder:'Verantwortliche und Folgemaßnahmen'}
  ]
};
const PROCESS_REQUIRED_FIELDS={
  discipline:['subject','incident'],
  race:['session','participants'],
  admin:['reason'],
  finance:['counterparty','amount'],
  esport:['team','goal']
};
function currentTier(){ return Number(AUTH.profile?.access_tier||0); }
function isTier3Manager(){ return currentTier()>=3&&AUTH.profile?.access_role==='tier3_manager'; }
function isCeoProfile(){ return currentTier()===3&&String(AUTH.profile?.position||'').trim().toLowerCase()==='ceo'; }
function processRequiredTier(code){
  return Number(findProcess(code)?.minimumTier||3);
}
function canStartProcess(code){
  const process=findProcess(code);
  return Boolean(process?.isPublished&&currentTier()>=Number(process.minimumTier||1));
}
function upsertManagedRow(list,payload){
  const row=payload.new||payload.old;
  if(!row?.id) return;
  const index=list.findIndex(item=>item.id===row.id);
  if(payload.eventType==='DELETE'){
    if(index>=0) list.splice(index,1);
    return;
  }
  if(index<0) list.push(row);
  else list[index]=row;
}
function syncDocumentTemplateTypes(){
  if(typeof ALL_DOCUMENT_TYPES==='undefined') return;
  for(let index=ALL_DOCUMENT_TYPES.length-1;index>=0;index--){
    if(String(ALL_DOCUMENT_TYPES[index].key||'').startsWith('template-')) ALL_DOCUMENT_TYPES.splice(index,1);
  }
  DB.documentTemplates.filter(template=>template.is_published&&(template.available_tiers||[]).map(Number).includes(currentTier())||
    DB.caseDocuments.some(document=>document.documentType===`template-${template.id}`)).forEach(template=>{
    ALL_DOCUMENT_TYPES.push({
      key:`template-${template.id}`,title:template.title,group:'Prozessspezifische Unterlagen',
      description:template.description||'Freigegebene Formularvorlage',fields:template.fields||[],
      template:'standard',requiresApproval:false,managedTemplate:true,isPublished:Boolean(template.is_published),
      availableTiers:(template.available_tiers||[]).map(Number)
    });
  });
}
function showAccessNotice(message){
  hideSaveToast();
  const notice=document.getElementById('accessNotice');
  if(!notice){ window.alert(message); return; }
  notice.textContent=message;
  notice.hidden=false;
  notice.classList.add('is-visible');
  clearTimeout(showAccessNotice.timer);
  showAccessNotice.timer=setTimeout(()=>{
    notice.classList.remove('is-visible');
    notice.hidden=true;
  },6500);
}
function hideSaveToast(){
  const toast=document.getElementById('saveToast');
  if(!toast) return;
  toast.classList.remove('is-visible','is-saving');
  clearTimeout(showSaveToast.timer);
  setTimeout(()=>{ if(!toast.classList.contains('is-visible')) toast.hidden=true; },220);
}
function showSavingToast(message){
  const toast=document.getElementById('saveToast'), text=document.getElementById('saveToastMessage');
  if(!toast||!text) return;
  text.textContent=message;
  const mark=toast.querySelector('.save-toast-mark');
  if(mark) mark.textContent='';
  toast.hidden=false;
  toast.classList.add('is-saving');
  toast.classList.remove('is-visible');
  requestAnimationFrame(()=>toast.classList.add('is-visible'));
  clearTimeout(showSaveToast.timer);
}
function showSaveToast(message){
  const toast=document.getElementById('saveToast'), text=document.getElementById('saveToastMessage');
  if(!toast||!text) return;
  text.textContent=message;
  const mark=toast.querySelector('.save-toast-mark');
  if(mark) mark.textContent='✓';
  toast.hidden=false;
  toast.classList.remove('is-saving');
  toast.classList.remove('is-visible');
  requestAnimationFrame(()=>toast.classList.add('is-visible'));
  clearTimeout(showSaveToast.timer);
  showSaveToast.timer=setTimeout(()=>{
    toast.classList.remove('is-visible');
    setTimeout(()=>{ if(!toast.classList.contains('is-visible')) toast.hidden=true; },220);
  },3200);
}
function workflowApprovalTier(code){
  return Number(findProcess(code)?.requiredApprovalTier||3);
}
function processNeedsCeoApproval(code){
  return Boolean(findProcess(code)?.requiresCeoApproval);
}
function makeProcessWorkflow(code){
  const tier=currentTier(), userId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const createdByName=AUTH.profile?.display_name||AUTH.profile?.email||'';
  const approvalStatus=tier>=3?'Freigegeben':'Tier-3-Prüfung ausstehend';
  return {
    createdById:userId,createdByName,
    createdByTier:tier,ownerTier:tier>=3?0:3,approvalStatus,
    nextAction:tier>=3?'Durch Tier 3 eröffnet; keine zusätzliche Bestätigung erforderlich.':'Unabhängige Prüfung und dokumentierte Freigabe durch Tier 3',
    requiredApprovalTier:3,requiresCeoApproval:processNeedsCeoApproval(code),
    history:[{id:uid(),action:'created',actorId:userId,actorName:createdByName,actorTier:tier,reason:tier>=3?`Prozess ${code} durch Tier 3 eröffnet und freigegeben.`:`Prozess ${code} eröffnet; Tier-3-Prüfung erforderlich.`,ts:Date.now()}]
  };
}
function processWorkflowPanel(c){
  if(!c.processCode) return '';
  const workflow=c.processWorkflow||{};
  const tier=currentTier(), actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const history=Array.isArray(workflow.history)?workflow.history:[];
  const last=history[history.length-1];
  const pending=String(workflow.approvalStatus||'Noch nicht vorgelegt');
  const ownCase=workflow.createdById===actorId;
  const canTier3=tier>=3;
  const buttons=[];
  if(tier===1&&workflow.ownerTier===1&&['Noch nicht vorgelegt','Zur Ergänzung zurückgegeben'].includes(pending)){
    if(c.processCode==='07b') buttons.push(`<button class="btn gold" onclick="actOnProcessCase('${c.id}','escalate_t3')">An Tier 3 eskalieren</button>`);
    else buttons.push(`<button class="btn primary" onclick="actOnProcessCase('${c.id}','submit_tier2')">Zur Tier-2-Prüfung senden</button>`);
  }
  if(tier>=2&&workflow.ownerTier===2&&pending==='Tier-2-Prüfung ausstehend'){
    if((tier===3||!ownCase)&&Number(workflow.requiredApprovalTier||2)<=2) buttons.push(`<button class="btn primary" onclick="actOnProcessCase('${c.id}','approve_t2')">Prüfung abschließen</button>`);
    buttons.push(`<button class="btn gold" onclick="actOnProcessCase('${c.id}','escalate_t3')">An Tier 3 eskalieren</button>`);
    buttons.push(`<button class="btn" onclick="actOnProcessCase('${c.id}','return_t1')">Zur Ergänzung zurückgeben</button>`);
  }
  if(canTier3&&workflow.ownerTier===3&&pending==='Tier-3-Prüfung ausstehend'){
    buttons.push(`<button class="btn primary" onclick="actOnProcessCase('${c.id}','approve_t3')">Tier-3-Prüfung abschließen</button>`);
    buttons.push(`<button class="btn gold" onclick="actOnProcessCase('${c.id}','send_ceo')">CEO-Entscheidung anfordern</button>`);
    buttons.push(`<button class="btn" onclick="actOnProcessCase('${c.id}','return_t1')">Zur Ergänzung zurückgeben</button>`);
  }
  if((isCeoProfile()||canTier3)&&workflow.ownerTier===3&&pending==='CEO-Entscheidung ausstehend'){
    if((!ownCase&&last?.actorId!==actorId)||canTier3) buttons.push(`<button class="btn primary" onclick="actOnProcessCase('${c.id}','ceo_decide')">CEO-Entscheidung dokumentieren</button>`);
    buttons.push(`<button class="btn" onclick="actOnProcessCase('${c.id}','return_t1')">Zur weiteren Prüfung zurückgeben</button>`);
  }
  if(tier===1&&c.processCode==='D5'&&pending==='Freigegeben'&&workflow.implementationStatus!=='Umgesetzt'){
    buttons.push(`<button class="btn primary" onclick="actOnProcessCase('${c.id}','implement_measure')">Freigegebene Maßnahme umsetzen</button>`);
  }
  const historyRows=history.slice().reverse().map(item=>`<tr><td>${fmtDateTime(item.ts)}</td><td>${esc(item.actionLabel||item.action)}</td><td>${esc(item.actorName||'—')} · Tier ${esc(item.actorTier||'—')}</td><td>${esc(item.reason||'—')}</td></tr>`).join('');
  const nextAction=workflow.nextAction||'Zuständige Prüfstelle festlegen.';
  const decisionNote=workflow.decision?`<p><strong>Dokumentiertes Ergebnis:</strong> ${esc(workflow.decision)}</p>`:'';
  return `<section class="panel process-workflow-panel"><div class="sectiontitle">Zuständigkeit &amp; Freigabe</div>
    <div class="process-workflow-summary"><div><span>Prozess</span><strong>${esc(c.processCode)} · ${esc(c.processTitle||'')}</strong></div><div><span>Aktuelle Prüfstufe</span><strong>${workflow.ownerTier?`Tier ${esc(workflow.ownerTier)}`:['Freigegeben','Abgelehnt'].includes(pending)?'Abgeschlossen':'Noch offen'}</strong></div><div><span>Freigabestatus</span><strong>${esc(pending)}</strong></div><div><span>Nächster Schritt</span><strong>${esc(nextAction)}</strong></div></div>
    ${workflow.requiresCeoApproval&&tier<3?'<p class="note">Dieser Vorgang benötigt eine dokumentierte CEO-Freigabe. Der CEO bleibt im System eine gesondert gekennzeichnete Tier-3-Rolle.</p>':''}
    ${tier<3&&ownCase&&pending!=='Noch nicht vorgelegt'&&!['Freigegeben','Abgelehnt'].includes(pending)?'<p class="note">Du kannst deine eigene Akte nicht unabhängig freigeben. Die Prüfung muss durch eine andere berechtigte Person erfolgen.</p>':''}
    ${decisionNote}<div class="process-workflow-actions"><button class="btn gold" onclick="printProcessWorkflowReport('${c.id}')">Prüf- / Übergabevermerk als PDF</button>${buttons.join('')}</div>
    ${historyRows?`<details class="process-workflow-history"><summary>Übergaben und Prüfverlauf</summary><div class="table-scroll"><table><thead><tr><th>Zeitpunkt</th><th>Aktion</th><th>Bearbeitung</th><th>Begründung / Auftrag</th></tr></thead><tbody>${historyRows}</tbody></table></div></details>`:''}
  </section>`;
}
function caseProcessRequestBanner(c){
  const tableRequests=DB.caseProcessRequests.filter(request=>request.case_id===c.id&&request.status==='Tier-3-Prüfung ausstehend');
  const legacyRequests=(c.processLinkRequests||[]).filter(request=>request.status==='Tier-3-Prüfung ausstehend').map(request=>({
    process_title:findProcess(request.processCode)?.title||request.processCode,
    requested_by_name:request.requestedByName,created_at:request.createdAt
  }));
  const pending=[...tableRequests,...legacyRequests];
  if(!pending.length) return '';
  return `<section class="case-process-request-banner" role="status" aria-live="polite"><span class="request-banner-mark" aria-hidden="true">!</span><div><strong>Prozessanfrage gesendet · ${pending.length}</strong>${pending.map(request=>`<p><b>${esc(request.process_title||'Prozess')}</b> wurde von ${esc(request.requested_by_name||'Mitarbeitenden')} zur Tier-3-Prüfung angefragt · ${fmtDateTime(request.created_at)}.</p>`).join('')}</div></section>`;
}
function caseSubmissionFor(caseId){
  return DB.caseSubmissions.filter(item=>item.case_id===caseId)
    .sort((a,b)=>new Date(b.updated_at||b.created_at||0)-new Date(a.updated_at||a.created_at||0))[0]||null;
}
function caseSubmissionStatusLabel(status){
  return ({
    awaiting_review:'Zur Prüfung eingereicht',
    awaiting_signature:'Zur Unterschrift eingereicht',
    in_progress:'In Bearbeitung · Tier 3',
    returned:'Zur Korrektur zurückgegeben',
    forwarded:'An Mitarbeitende weitergeleitet',
    approved:'Prüfung freigegeben',
    signed:'Unterschrieben'
  })[status]||status||'Nicht eingereicht';
}
function caseSubmissionPanel(c){
  const submission=caseSubmissionFor(c.id),actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const terminal=['approved','signed'].includes(submission?.status);
  const active=Boolean(submission&&!terminal);
  const editable=active&&['returned','forwarded'].includes(submission.status)&&submission.assigned_to===actorId;
  const canSubmit=active?editable:!submission;
  const history=Array.isArray(submission?.history)?submission.history:[];
  const signoff=submission?.status==='signed'?history.slice().reverse().find(item=>['sign','signed','submitted_and_signed','direct_signature'].includes(item.action)||item.actionLabel?.includes('Unterschrift')):null;
  const signature=signoff?`<div class="note"><strong>Digitale Unterschrift:</strong> ${esc(signoff.actorName||submission.assigned_to_name||submission.requested_by_name||'—')}<br><small>${fmtDateTime(signoff.ts||submission.updated_at||submission.created_at)}</small></div>`:'';
  return `<section class="panel case-submission-panel"><div class="case-submission-heading"><div><span class="eyebrow">Prüfung &amp; Unterschrift</span><h2>Aktenübergabe</h2></div><span class="tag ${terminal?'decided':active?'invest':'open'}">${esc(caseSubmissionStatusLabel(submission?.status))}</span></div>
    ${submission?`<p>${submission.route==='signature'?'Unterschriftsweg':'Prüfweg'} · Eingereicht von ${esc(submission.requested_by_name||'Mitarbeitenden')} · ${fmtDateTime(submission.updated_at||submission.created_at)}${submission.assigned_to_name?` · Zuständig: ${esc(submission.assigned_to_name)}`:''}</p>${submission.review_note?`<p class="note"><strong>Tier-3-Vermerk:</strong> ${esc(submission.review_note)}</p>`:''}${signature}${history.length?`<details><summary>Übergabeverlauf</summary><ol>${history.slice().reverse().map(item=>`<li>${fmtDateTime(item.ts)} · ${esc(item.actorName||'—')} · ${esc(item.actionLabel||item.action)} — ${esc(item.reason||'')}</li>`).join('')}</ol></details>`:''}`:'<p>Reiche die fertige Akte mit ihren Verwarnungen und Unterlagen zur Prüfung oder Unterschrift im Tier-3 Application Center ein.</p>'}
    ${currentTier()>=3?'<button class="btn" onclick="go(\'case-review-center\')">Application Center öffnen</button>':''}
    ${canSubmit?`<div class="actions"><button class="btn primary" onclick="saveCaseAndSubmit('review')">${editable?'Änderungen speichern &amp; erneut zur Prüfung senden':'Akte speichern &amp; zur Prüfung einsenden'}</button>${isTier3Manager()?`<button class="btn gold" onclick="saveCaseAndSubmit('signature')">${editable?'Änderungen speichern &amp; erneut unterschreiben':'Akte speichern &amp; direkt unterschreiben'}</button>`:`<button class="btn gold" onclick="saveCaseAndSubmit('signature')">${editable?'Änderungen speichern &amp; erneut zur Unterschrift senden':'Akte speichern &amp; zur Unterschrift einsenden'}</button>`}</div>`:''}
  </section>`;
}
async function actOnProcessCase(caseId,action){
  const c=DB.cases.find(item=>item.id===caseId);
  if(!c?.processCode){ showAccessNotice('Der Prozessvorgang wurde nicht gefunden.'); return; }
  const workflow=c.processWorkflow||{};
  const tier=currentTier(), actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const ownCase=workflow.createdById===actorId;
  const permitted={
    submit_tier2:tier===1&&workflow.ownerTier===1&&['Noch nicht vorgelegt','Zur Ergänzung zurückgegeben'].includes(workflow.approvalStatus),
    approve_t2:tier>=2&&workflow.ownerTier===2&&workflow.approvalStatus==='Tier-2-Prüfung ausstehend'&&(tier===3||!ownCase)&&Number(workflow.requiredApprovalTier||2)<=2,
    escalate_t3:(tier>=2&&workflow.ownerTier===2&&workflow.approvalStatus==='Tier-2-Prüfung ausstehend')||(tier===1&&c.processCode==='07b'&&workflow.ownerTier===1&&['Noch nicht vorgelegt','Zur Ergänzung zurückgegeben'].includes(workflow.approvalStatus)),
    approve_t3:tier===3&&workflow.ownerTier===3&&workflow.approvalStatus==='Tier-3-Prüfung ausstehend',
    send_ceo:tier===3&&workflow.ownerTier===3&&workflow.approvalStatus==='Tier-3-Prüfung ausstehend',
    ceo_decide:tier===3&&workflow.ownerTier===3&&workflow.approvalStatus==='CEO-Entscheidung ausstehend',
    implement_measure:tier===1&&c.processCode==='D5'&&workflow.approvalStatus==='Freigegeben'&&workflow.implementationStatus!=='Umgesetzt',
    return_t1:tier>=2&&workflow.ownerTier>0&&!['Freigegeben','Abgelehnt'].includes(workflow.approvalStatus)
  }[action];
  if(!permitted){
    const approvalAction=['approve_t2','approve_t3','ceo_decide'].includes(action);
    showAccessNotice(approvalAction&&ownCase?'Eine eigene Akte darf nicht selbst unabhängig freigegeben werden. Bitte eine andere berechtigte Person einsetzen.':action==='ceo_decide'&&!isCeoProfile()?'Nur ein als CEO gekennzeichnetes Tier-3-Konto darf diese Entscheidung treffen.':'Diese Aktion ist für deine Tier-Stufe oder den aktuellen Freigabestatus nicht freigegeben. Die Akte bleibt unverändert.');
    return;
  }
  if((action==='approve_t2'||action==='approve_t3'||action==='ceo_decide')&&ownCase&&tier<3){
    showAccessNotice('Eine eigene Akte darf nicht selbst freigegeben werden. Bitte eine unabhängige Person der zuständigen Prüfstufe einsetzen.');
    return;
  }
  if(action==='ceo_decide'&&tier<3&&['subject','participants','owner'].some(key=>/\bceo\b/i.test(String(c.processFields?.[key]||'')))){
    showAccessNotice('Der CEO ist selbst betroffen. Es ist keine unabhängige Vertretungsstelle im System hinterlegt; die Entscheidung wurde daher gesperrt.');
    return;
  }
  const labels={submit_tier2:'An Tier 2 übergeben',approve_t2:'Tier-2-Prüfung freigegeben',escalate_t3:'An Tier 3 eskaliert',approve_t3:'Tier-3-Prüfung freigegeben',send_ceo:'CEO-Entscheidung angefordert',ceo_decide:'CEO-Entscheidung dokumentiert',return_t1:'Zur Ergänzung zurückgegeben',implement_measure:'Freigegebene Maßnahme umgesetzt'};
  const needsReason=action!=='submit_tier2'||workflow.approvalStatus==='Zur Ergänzung zurückgegeben';
  const reason=needsReason?window.prompt('Begründung / konkreter nächster Arbeitsauftrag:',''):'Übergabe zur fachlichen Prüfung.';
  if(reason===null) return;
  if(needsReason&&!reason.trim()){
    showAccessNotice('Bitte eine konkrete Begründung oder einen klaren Arbeitsauftrag eintragen.');
    return;
  }
  let decision='';
  let delegatedTier=0;
  if(['approve_t2','approve_t3'].includes(action)){
    decision=window.prompt('Freizugebendes Ergebnis / Entscheidung:','Freigegeben')?.trim()||'';
    if(!decision) return;
  }else if(action==='ceo_decide'){
    const outcomes=['Freigegeben','Abgelehnt','Änderung verlangt','Weitere Prüfung angeordnet','Bearbeitung delegiert'];
    decision=window.prompt(`CEO-Ergebnis:\n${outcomes.map((item,index)=>`${index+1}. ${item}`).join('\n')}`,'Freigegeben')?.trim()||'';
    if(!outcomes.includes(decision)){
      showAccessNotice('Bitte eines der angezeigten CEO-Ergebnisse exakt auswählen.');
      return;
    }
    if(['Weitere Prüfung angeordnet','Bearbeitung delegiert'].includes(decision)){
      delegatedTier=Number(window.prompt('Zielstufe für die weitere Bearbeitung (2 oder 3):','3'));
      if(![2,3].includes(delegatedTier)){
        showAccessNotice('Für eine weitere Prüfung oder Delegation muss Tier 2 oder Tier 3 angegeben werden.');
        return;
      }
    }
  }
  const oldCase=JSON.parse(JSON.stringify(c));
  const now=Date.now();
  const nextStatus=action==='return_t1'?'Zur Ergänzung zurückgegeben':
    action==='submit_tier2'?'Tier-2-Prüfung ausstehend':
    action==='escalate_t3'?'Tier-3-Prüfung ausstehend':
    action==='send_ceo'?'CEO-Entscheidung ausstehend':
    action==='approve_t3'&&workflow.requiresCeoApproval?'CEO-Entscheidung ausstehend':
    action==='ceo_decide'&&decision==='Abgelehnt'?'Abgelehnt':
    action==='ceo_decide'&&decision==='Änderung verlangt'?'Zur Ergänzung zurückgegeben':
    action==='ceo_decide'&&decision==='Weitere Prüfung angeordnet'?`Tier-${delegatedTier}-Prüfung ausstehend`:
    action==='ceo_decide'&&decision==='Bearbeitung delegiert'?`Tier-${delegatedTier}-Prüfung ausstehend`:
    'Freigegeben';
  const nextOwner=action==='return_t1'?1:action==='submit_tier2'?2:action==='escalate_t3'||action==='send_ceo'?3:
    nextStatus==='CEO-Entscheidung ausstehend'?3:
    action==='ceo_decide'&&['Weitere Prüfung angeordnet','Bearbeitung delegiert'].includes(decision)?delegatedTier:
    nextStatus==='Zur Ergänzung zurückgegeben'?1:0;
  const eventRecord={
    id:uid(),action,actionLabel:labels[action],actorId,
    actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',
    actorTier:tier,reason:reason.trim(),decision,ts:now
  };
  c.processWorkflow={...workflow,ownerTier:nextOwner,approvalStatus:nextStatus,
    requiredApprovalTier:workflow.requiredApprovalTier||workflowApprovalTier(c.processCode),
    nextAction:nextStatus==='Freigegeben'?'Freigegebene Maßnahme dokumentiert umsetzen.':
      nextStatus==='Abgelehnt'?'Entscheidung mitteilen und Vorgang abschließen.':
      nextStatus==='CEO-Entscheidung ausstehend'?'CEO-Entscheidung durch unabhängiges CEO-Konto dokumentieren.':
      nextStatus==='Tier-2-Prüfung ausstehend'?'Unabhängige Tier-2-Prüfung durchführen.':
      nextStatus==='Tier-3-Prüfung ausstehend'?'Unabhängige Tier-3-Prüfung durchführen.':
      nextStatus==='Zur Ergänzung zurückgegeben'?'Angeforderte Unterlagen ergänzen und erneut vorlegen.':'',
    history:[...(workflow.history||[]),eventRecord]};
  if(decision) c.processWorkflow.decision=decision;
  if(action==='return_t1') c.processWorkflow.returnReason=reason.trim();
  if(action==='implement_measure'){
    c.processWorkflow.implementationStatus='Umgesetzt';
    c.processWorkflow.implementationReport=reason.trim();
    c.processWorkflow.nextAction='Umsetzung dokumentiert.';
  }
  c.updatedAt=now;
  c.history=[...(c.history||[]),{ts:now,text:`${labels[action]}: ${reason.trim()}`,actorId,actorTier:tier}];
  const activityId=uid();
  DB.caseActivityLog.unshift({id:activityId,caseId:c.id,stw:c.stw,action:labels[action],category:c.category||c.processCode,ts:now});
  saveKey(KEYS.cases,DB.cases);
  saveKey(KEYS.caseActivityLog,DB.caseActivityLog);
  try{
    await persist.cases();
    if(SUPABASE.lastSyncError) throw SUPABASE.lastSyncError;
  }catch(error){
    DB.cases[DB.cases.findIndex(item=>item.id===caseId)]=oldCase;
    DB.caseActivityLog=DB.caseActivityLog.filter(item=>item.id!==activityId);
    saveKey(KEYS.cases,DB.cases);
    saveKey(KEYS.caseActivityLog,DB.caseActivityLog);
    console.error('Prozessaktion konnte nicht gespeichert werden',error);
    showAccessNotice(`Aktion konnte nicht gespeichert werden. ${error?.message||'Bitte Verbindung und Berechtigungen prüfen.'}`);
    return;
  }
  go('caseform',caseId);
}
function findProcess(code){
  const managed=DB.processDefinitions.find(item=>item.process_code===code&&
    (item.is_published||item.publish_to_kb||currentTier()>=3));
  if(managed){
    const category=PROCESS_CATALOG.find(item=>item.group===managed.category);
    return {
      code:managed.process_code,title:managed.title,purpose:managed.purpose||'',
      summary:managed.summary||'',group:managed.category,categoryName:category?.name||'Management',
      minimumTier:Number(managed.minimum_tier||1),requiredApprovalTier:3,
      requiresCeoApproval:Boolean(managed.requires_ceo_approval),keywords:managed.keywords||[],
      managed:true,isPublished:Boolean(managed.is_published),publishToKB:Boolean(managed.publish_to_kb)
    };
  }
  const historical=DB.cases.find(item=>item.processCode===code||item.activeProcessCodes?.includes(code));
  if(historical) return {
    code,title:historical.processTitle||code,purpose:'Historische Prozessdefinition',
    summary:historical.processFields?.summary||'',group:'admin',categoryName:historical.processGroup||'Historische Prozesse',
    minimumTier:3,requiredApprovalTier:3,requiresCeoApproval:Boolean(historical.processWorkflow?.requiresCeoApproval),
    managed:true,isPublished:false,keywords:[]
  };
  return null;
}
function processCatalogCategories(){
  const groups=PROCESS_CATALOG.map(category=>({...category,processes:[...category.processes]}));
  DB.processDefinitions.filter(item=>item.is_published||currentTier()>=3).forEach(item=>{
    const category=groups.find(group=>group.group===item.category);
    if(!category) return;
    category.processes.push({
      code:item.process_code,title:item.title,purpose:item.purpose||'',summary:item.summary||'',
      group:item.category,category:category.name,minimumTier:Number(item.minimum_tier||1),
      managed:true,isPublished:Boolean(item.is_published),publishToKB:Boolean(item.publish_to_kb)
    });
  });
  return groups;
}
function processAudienceLabel(process){
  return `Direkte Eröffnung ab Tier ${Number(process.minimumTier||1)} · Freigabe durch Tier ${Number(process.requiredApprovalTier||3)}`;
}
function pageProcessManagement(){
  const editing=DB.processDefinitions.find(item=>item.id===ROUTE.id)||null;
  const rows=DB.processDefinitions.slice().sort((a,b)=>String(a.process_code).localeCompare(String(b.process_code))).map(item=>`<article class="management-list-item"><div><strong>${esc(item.process_code)} · ${esc(item.title)}</strong><p>${esc(item.purpose||item.summary||'')}</p><small>${esc(item.is_published?'VERÖFFENTLICHT':'ENTWURF')} · ab Tier ${Number(item.minimum_tier||1)} · ${item.publish_to_kb?'auch in Database KB':''}</small></div><div class="actions"><button class="btn small" onclick="go('process-management','${esc(item.id)}')">Bearbeiten</button><button class="btn small ${item.is_published?'':'primary'}" onclick="toggleManagedProcess('${esc(item.id)}',${!item.is_published})">${item.is_published?'Zurückziehen':'Veröffentlichen'}</button></div></article>`).join('');
  return `<div class="pagehead"><div><div class="eyebrow">Tier 3 Manager · Richtlinien &amp; Abläufe</div><h1>Prozessmanagement</h1><p>Der frühere Standardkatalog wurde geleert. Erstelle hier neue Prozessbeschreibungen, lege Zugriffs- und Freigabestufen fest und entscheide unabhängig über die Veröffentlichung im Prozesskatalog und in der Database KB.</p></div><span class="tier-office-badge">TIER 3 MANAGER</span></div>
    <div class="management-card-grid"><section class="panel"><div class="eyebrow">Prozessdefinition</div><h2>${editing?'Prozess bearbeiten':'Neuen Prozess erstellen'}</h2><form onsubmit="saveProcessDefinition(event)">
      <div class="management-fields">
        <div class="field"><label for="managedProcessCode">Kennung</label><input id="managedProcessCode" required maxlength="12" pattern="[A-Z0-9-]{2,12}" value="${esc(editing?.process_code||'')}" ${editing?'readonly':''} placeholder="z. B. HR-01"></div>
        <div class="field"><label for="managedProcessTitle">Titel</label><input id="managedProcessTitle" required maxlength="120" value="${esc(editing?.title||'')}"></div>
        <div class="field"><label for="managedProcessCategory">Bereich</label><select id="managedProcessCategory">${[['discipline','Disziplin & Prüfung'],['race','Rennorganisation'],['admin','Verwaltung & HR'],['finance','Finanzen'],['esport','CFC Esport']].map(([value,label])=>`<option value="${value}" ${editing?.category===value?'selected':''}>${label}</option>`).join('')}</select></div>
        <div class="field"><label for="managedProcessTier">Direkte Eröffnung ab</label><select id="managedProcessTier">${[1,2,3].map(tier=>`<option value="${tier}" ${Number(editing?.minimum_tier||1)===tier?'selected':''}>Tier ${tier}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="managedProcessPurpose">Zweck</label><textarea id="managedProcessPurpose" required rows="3" maxlength="2000">${esc(editing?.purpose||'')}</textarea></div>
      <div class="field"><label for="managedProcessSummary">Ablauf / Zusammenfassung</label><textarea id="managedProcessSummary" rows="4" maxlength="5000">${esc(editing?.summary||'')}</textarea></div>
      <div class="field"><label for="managedProcessKeywords">Database KB-Stichwörter (ein Stichwort je Zeile)</label><textarea id="managedProcessKeywords" rows="3" maxlength="1000">${esc((editing?.keywords||[]).join('\n'))}</textarea></div>
      <label class="checkline"><input id="managedProcessPublished" type="checkbox" ${editing?.is_published?'checked':''}> Nach dem Speichern für Mitarbeitende veröffentlichen</label>
      <label class="checkline"><input id="managedProcessKB" type="checkbox" ${editing?.publish_to_kb?'checked':''}> Prozessbeschreibung in der Database KB veröffentlichen</label>
      <label class="checkline"><input id="managedProcessCEO" type="checkbox" ${editing?.requires_ceo_approval?'checked':''}> Zusätzliche CEO-Freigabe erforderlich</label>
      <div class="form-actions"><button class="btn" type="button" onclick="go('process-management')">Neuer Entwurf</button><button class="btn primary" type="submit">${editing?'Änderungen speichern':'Prozess speichern'}</button></div>
    </form></section><section class="panel"><div class="eyebrow">Veröffentlichte Inhalte</div><h2>Prozesse</h2><div class="management-list">${rows||'<div class="empty">Noch keine Prozesse gespeichert. Erstelle hier die neue Prozessbibliothek.</div>'}</div></section></div>`;
}
async function saveProcessDefinition(event){
  event.preventDefault();
  if(currentTier()<3||!SUPABASE.client){ showAccessNotice('Prozessdefinitionen benötigen Tier-3-Berechtigung und eine aktive Supabase-Verbindung.'); return; }
  const code=document.getElementById('managedProcessCode').value.trim().toUpperCase();
  const title=document.getElementById('managedProcessTitle').value.trim();
  if(!/^[A-Z0-9-]{2,12}$/.test(code)||!title){ showAccessNotice('Bitte eine gültige Prozesskennung und einen Titel eingeben.'); return; }
  const duplicate=DB.processDefinitions.some(item=>item.process_code===code&&item.id!==ROUTE.id);
  if(duplicate){ showAccessNotice(`Die Prozesskennung ${code} ist bereits vergeben.`); return; }
  const payload={
    process_code:code,title,purpose:document.getElementById('managedProcessPurpose').value.trim(),
    summary:document.getElementById('managedProcessSummary').value.trim(),
    category:document.getElementById('managedProcessCategory').value,
    minimum_tier:Number(document.getElementById('managedProcessTier').value),
    keywords:document.getElementById('managedProcessKeywords').value.split('\n').map(item=>item.trim()).filter(Boolean),
    publish_to_kb:document.getElementById('managedProcessKB').checked,
    requires_ceo_approval:document.getElementById('managedProcessCEO').checked,
    is_published:document.getElementById('managedProcessPublished').checked,updated_at:new Date().toISOString()
  };
  const editing=DB.processDefinitions.find(item=>item.id===ROUTE.id);
  const result=editing
    ?await SUPABASE.client.from('zfc_process_definitions').update(payload).eq('id',editing.id).select('*').single()
    :await SUPABASE.client.from('zfc_process_definitions').insert({...payload,created_by:AUTH.profile.id,created_by_name:AUTH.profile.display_name||AUTH.profile.email||''}).select('*').single();
  if(result.error){ console.error('Process definition save failed',result.error); showAccessNotice(`Prozess konnte nicht gespeichert werden: ${result.error.message}`); return; }
  const index=DB.processDefinitions.findIndex(item=>item.id===result.data.id);
  if(index<0) DB.processDefinitions.push(result.data); else DB.processDefinitions[index]=result.data;
  showAccessNotice('Prozessdefinition gespeichert.');
  go('process-management');
}
async function toggleManagedProcess(id,published){
  if(currentTier()<3||!SUPABASE.client) return;
  const result=await SUPABASE.client.from('zfc_process_definitions').update({is_published:published,updated_at:new Date().toISOString()}).eq('id',id).select('*').single();
  if(result.error){ console.error('Process publication update failed',result.error); showAccessNotice(`Veröffentlichungsstatus konnte nicht geändert werden: ${result.error.message}`); return; }
  const index=DB.processDefinitions.findIndex(item=>item.id===id);
  if(index>=0) DB.processDefinitions[index]=result.data;
  render();
}
function quickDocumentTypes(){
  const managed=DB.documentTemplates.filter(template=>template.is_published&&
    (template.available_tiers||[]).map(Number).includes(currentTier())).map(template=>({
      key:`template-${template.id}`,title:template.title,description:template.description||'Freigegebene Formularvorlage',
      fields:Array.isArray(template.fields)?template.fields:[]
    }));
  return [...QUICK_DOCUMENT_PRESETS,...managed];
}
function quickDocumentType(){
  return quickDocumentTypes().find(type=>type.key===(document.getElementById('quickDocumentType')?.value||''))
    ||quickDocumentTypes()[0];
}
function quickDocumentValues(type=quickDocumentType()){
  return (type?.fields||[]).map((label,index)=>({
    label,
    value:document.getElementById(`quickDocumentField${index}`)?.value?.trim()||''
  }));
}
function pageQuickDocuments(){
  const types=quickDocumentTypes(), selected=types[0];
  if(!selected) return '<div class="panel empty">Es sind keine Dokumentvorlagen verfügbar.</div>';
  return `<div class="pagehead"><div><div class="eyebrow">ZFC Racing · PDF-Werkstatt</div><h1>Sofort-<b>Dokumente</b></h1><p>Wähle ein vorbereitetes Schreiben, fülle die Felder aus und prüfe die A4-Vorschau. Die PDF wird direkt erstellt und nicht automatisch in einer Akte gespeichert.</p></div><div class="actions"><button class="btn" onclick="go('database-kb')">Zur Database KB</button></div></div>
    <div class="quick-document-layout"><section class="panel quick-document-form"><div class="eyebrow">1 · Dokumenttyp und Angaben</div><div class="field"><label for="quickDocumentType">Vorlage</label><select id="quickDocumentType">${types.map(type=>`<option value="${escAttr(type.key)}">${esc(type.title)}</option>`).join('')}</select><small>${esc(selected.description)}</small></div><div class="field"><label for="quickDocumentStatus">PDF-Ausgabe</label><select id="quickDocumentStatus"><option value="Entwurf">Entwurf (gekennzeichnet)</option><option value="Ausfertigung">Ausfertigung</option></select></div><div id="quickDocumentFields">${quickDocumentFieldsHtml(selected)}</div><div class="quick-document-privacy">Sofort-PDFs werden nur in deinem Browser erzeugt. Zum revisionssicheren Ablegen in einer Akte nutze den Dokumentvorgang der Akte.</div><button class="btn primary" type="button" onclick="downloadQuickDocumentPdf()">PDF erstellen und herunterladen</button></section>
    <section class="panel quick-document-preview-panel"><div class="eyebrow">2 · Live-Vorschau</div><div id="quickDocumentPreview" aria-live="polite"></div></section></div>`;
}
function quickDocumentFieldsHtml(type){
  return (type?.fields||[]).map((label,index)=>`<div class="field"><label for="quickDocumentField${index}">${esc(label)}</label><textarea id="quickDocumentField${index}" rows="${/sachverhalt|begründung|mitteilung|nachweise|beweise|stellungnahme|bericht|grundlage/i.test(label)?3:2}" placeholder="${escAttr(label)} …"></textarea></div>`).join('');
}
function renderQuickDocumentFields(){
  const type=quickDocumentType(), fields=document.getElementById('quickDocumentFields');
  if(!fields||!type) return;
  fields.innerHTML=quickDocumentFieldsHtml(type);
  renderQuickDocumentPreview();
}
function renderQuickDocumentPreview(){
  const node=document.getElementById('quickDocumentPreview'),type=quickDocumentType();
  if(!node||!type) return;
  const values=quickDocumentValues(type), status=document.getElementById('quickDocumentStatus')?.value||'Entwurf';
  const author=AUTH.profile?.display_name||AUTH.profile?.email||'ZFC Racing Stewards Office';
  node.innerHTML=`<article class="quick-document-sheet"><header><span>ZFC <b>RACING</b></span><small>STEWARD OFFICE · ${esc(status==='Entwurf'?'ENTWURF':'AUSFERTIGUNG')}</small></header><div class="quick-document-sheet-meta">${esc(today())} · ${esc(author)}</div><h2>${esc(type.title)}</h2><p class="quick-document-sheet-intro">${esc(type.description||'Offizielles Dokument')}</p>${values.map(item=>`<section class="quick-document-sheet-field"><h3>${esc(item.label)}</h3><p>${item.value?nl2br(esc(item.value)):'<span class="quick-document-placeholder">Noch nicht ausgefüllt</span>'}</p></section>`).join('')}<footer><span>Erstellt am ${esc(today())}</span><span>ZFC Racing · Stewards Office</span></footer></article>`;
}
function downloadQuickDocumentPdf(){
  const type=quickDocumentType();
  if(!type){ showAccessNotice('Bitte zuerst eine verfügbare Vorlage auswählen.'); return; }
  if(!window.jspdf?.jsPDF){ showAccessNotice('PDF-Engine nicht verfügbar. Bitte Seite neu laden.'); return; }
  try{
    const status=document.getElementById('quickDocumentStatus')?.value||'Entwurf';
    const author=AUTH.profile?.display_name||AUTH.profile?.email||'ZFC Racing Stewards Office';
    const values=quickDocumentValues(type),pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
    const left=18,right=192,bottom=272,lineHeight=5;
    let y=20;
    const header=()=>{
      pdf.setFont('helvetica','bold');pdf.setFontSize(12);pdf.setTextColor(200,16,46);
      pdf.text('ZFC RACING',left,12);
      pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(95,95,95);
      pdf.text(`STEWARD OFFICE · ${status==='Entwurf'?'ENTWURF':'AUSFERTIGUNG'}`,right,12,{align:'right'});
      pdf.setDrawColor(200,16,46);pdf.setLineWidth(.7);pdf.line(left,16,right,16);
    };
    const ensureSpace=height=>{
      if(y+height>bottom){pdf.addPage();header();y=24;}
    };
    header();
    pdf.setFont('helvetica','bold');pdf.setFontSize(19);pdf.setTextColor(25,25,25);
    const titleLines=pdf.splitTextToSize(type.title,right-left);
    titleLines.forEach(line=>{ensureSpace(9);pdf.text(line,left,y);y+=8;});
    pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(90,90,90);
    pdf.text(`Erstellt am ${today()} · ${author}`,left,y+2);y+=12;
    pdf.setDrawColor(220,220,220);pdf.line(left,y,right,y);y+=7;
    values.forEach(({label,value})=>{
      const labelLines=pdf.splitTextToSize(label.toUpperCase(),right-left);
      const contentLines=pdf.splitTextToSize(value||'Nicht angegeben',right-left);
      ensureSpace(7+Math.max(1,labelLines.length)*4+contentLines.length*lineHeight);
      pdf.setFont('helvetica','bold');pdf.setFontSize(9);pdf.setTextColor(150,120,28);
      labelLines.forEach(line=>{pdf.text(line,left,y);y+=4.5;});
      pdf.setFont('helvetica','normal');pdf.setFontSize(10);pdf.setTextColor(35,35,35);
      contentLines.forEach(line=>{ensureSpace(lineHeight);pdf.text(line,left,y);y+=lineHeight;});
      y+=4;
    });
    const pages=pdf.getNumberOfPages();
    for(let page=1;page<=pages;page++){
      pdf.setPage(page);pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(120,120,120);
      pdf.text(`${type.title} · ${status==='Entwurf'?'ENTWURF':'AUSFERTIGUNG'}`,left,286);
      pdf.text(`Seite ${page} / ${pages}`,right,286,{align:'right'});
    }
    const slug=type.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'zfc-dokument';
    pdf.save(`zfc-${slug}-${status==='Entwurf'?'entwurf':'ausfertigung'}-${today()}.pdf`);
  }catch(error){
    console.error('Quick document PDF generation failed',error);
    showAccessNotice(`PDF konnte nicht erstellt werden: ${error.message||error}`);
  }
}
function knowledgePreviewHtml({title,type,summary,content,keywords}){
  return `<article class="database-kb-card kb-preview-card"><div class="kb-card-heading"><span class="tag">${esc(type)}</span><span class="kb-preview-label">VORSCHAU · NICHT VERÖFFENTLICHT</span></div><h2>${esc(title||'Titel des Eintrags')}</h2>${summary?`<p class="kb-summary">${esc(summary)}</p>`:''}${content?`<div class="kb-content">${nl2br(esc(content))}</div>`:'<p class="quick-document-placeholder">Der Inhalt erscheint hier nach der Eingabe.</p>'}<div class="kb-keywords">${(keywords||[]).map(word=>`<span>${esc(word)}</span>`).join('')}</div></article>`;
}
function invalidateKnowledgePreview(form){
  if(!form) return;
  form.dataset.previewSignature='';
  const note=form.querySelector('[data-preview-note]');
  if(note) note.textContent='Änderungen erkannt. Vorschau bitte aktualisieren, bevor du veröffentlichst.';
}
function previewDatabaseKBEntry(){
  const form=document.querySelector('.database-kb-editor form'),node=document.getElementById('databaseKBPreview');
  if(!form||!node) return;
  const payload={
    title:document.getElementById('kbTitle').value.trim(),type:document.getElementById('kbCategory').value,
    summary:document.getElementById('kbSummary').value.trim(),content:document.getElementById('kbContent').value.trim(),
    keywords:document.getElementById('kbKeywords').value.split('\n').map(item=>item.trim()).filter(Boolean)
  };
  node.innerHTML=knowledgePreviewHtml(payload);
  form.dataset.previewSignature=JSON.stringify(payload);
  const note=form.querySelector('[data-preview-note]');
  if(note) note.textContent='Vorschau aktuell. Veröffentliche erst, nachdem du Inhalt und Format geprüft hast.';
}
function previewDocumentTemplateForKB(){
  const form=document.querySelector('.management-card-grid form'),node=document.getElementById('documentTemplateKBPreview');
  if(!form||!node) return;
  const payload={
    title:document.getElementById('templateTitle').value.trim(),
    description:document.getElementById('templateDescription').value.trim(),
    fields:document.getElementById('templateFields').value.split('\n').map(field=>field.trim()).filter(Boolean),
    keywords:document.getElementById('templateKeywords').value.split('\n').map(item=>item.trim()).filter(Boolean)
  };
  node.innerHTML=knowledgePreviewHtml({title:payload.title,type:'Fertigformular',summary:payload.description,content:payload.fields.join('\n'),keywords:payload.keywords});
  form.dataset.previewSignature=JSON.stringify(payload);
  const note=form.querySelector('[data-preview-note]');
  if(note) note.textContent='Vorschau aktuell. Veröffentliche erst, nachdem du das Formular geprüft hast.';
}
function pageDocumentTemplates(){
  const editing=DB.documentTemplates.find(item=>item.id===ROUTE.id)||null;
  const rows=DB.documentTemplates.slice().sort((a,b)=>String(a.title).localeCompare(String(b.title),'de')).map(item=>`<article class="management-list-item"><div><strong>${esc(item.title)}</strong><p>${esc(item.description||'')}</p><small>${esc(item.is_published?'VERÖFFENTLICHT':'ENTWURF')} · Tier ${(item.available_tiers||[]).map(Number).join(', ')} · ${(item.fields||[]).length} Felder · ${item.publish_to_kb?'auch in Database KB':''}</small></div><div class="actions"><button class="btn small" onclick="go('document-templates','${esc(item.id)}')">Bearbeiten</button><button class="btn small ${item.is_published?'':'primary'}" onclick="toggleDocumentTemplate('${esc(item.id)}',${!item.is_published})">${item.is_published?'Zurückziehen':'Veröffentlichen'}</button></div></article>`).join('');
  const selectedTiers=(editing?.available_tiers||[1,2,3]).map(Number);
  return `<div class="pagehead"><div><div class="eyebrow">Tier 3 Manager · Dokumente</div><h1>Dokumenterstellung</h1><p>Erstelle ausfüllbare Aktenformulare. Prozesskatalog und Database KB sind getrennte Veröffentlichungen; Vorlagen können unabhängig in Akten oder der KB sichtbar gemacht werden.</p></div><div class="actions"><button class="btn gold" onclick="go('quick-documents')">Sofort-PDF erstellen</button><span class="tier-office-badge">TIER 3 MANAGER</span></div></div>
    <div class="management-card-grid"><section class="panel"><div class="eyebrow">Formularvorlage</div><h2>${editing?'Vorlage bearbeiten':'Neue Vorlage erstellen'}</h2><form onsubmit="saveDocumentTemplate(event)">
      <div class="field"><label for="templateTitle">Titel</label><input id="templateTitle" required maxlength="120" value="${esc(editing?.title||'')}"></div>
      <div class="field"><label for="templateDescription">Beschreibung</label><textarea id="templateDescription" rows="2" maxlength="1000">${esc(editing?.description||'')}</textarea></div>
      <div class="field"><label for="templateFields">Formularfelder (ein Feld je Zeile)</label><textarea id="templateFields" required rows="7" placeholder="Name der antragstellenden Person&#10;Sachverhalt&#10;Gewünschte Maßnahme">${esc((editing?.fields||[]).join('\n'))}</textarea></div>
      <div class="field"><label for="templateKeywords">Database KB-Stichwörter (ein Stichwort je Zeile)</label><textarea id="templateKeywords" rows="3" maxlength="1000">${esc((editing?.keywords||[]).join('\n'))}</textarea></div>
      <fieldset class="process-kind-picker"><legend>Verfügbare Tier-Stufen</legend><div class="process-kind-options">${[1,2,3].map(tier=>`<label class="process-kind-option"><input type="checkbox" name="templateTier" value="${tier}" ${selectedTiers.includes(tier)?'checked':''}><span><strong>Tier ${tier}</strong><small>Vorlage in Akten dieser Stufe auswählbar</small></span></label>`).join('')}</div></fieldset>
      <label class="checkline"><input id="templatePublished" type="checkbox" ${editing?.is_published?'checked':''}> Nach dem Speichern veröffentlichen</label>
      <label class="checkline"><input id="templateKB" type="checkbox" ${editing?.publish_to_kb?'checked':''}> Vorlage zusätzlich in der Database KB veröffentlichen</label>
      <button class="btn gold" type="button" onclick="previewDocumentTemplateForKB()">Database-KB-Vorschau aktualisieren</button><small data-preview-note>Prüfe die Darstellung, bevor du diese Vorlage in der Database KB veröffentlichst.</small><div id="documentTemplateKBPreview" class="kb-preview-area" aria-live="polite"></div>
      <div class="form-actions"><button class="btn" type="button" onclick="go('document-templates')">Neue Vorlage</button><button class="btn primary" type="submit">${editing?'Änderungen speichern':'Vorlage speichern'}</button></div>
    </form></section><section class="panel"><div class="eyebrow">Vorlagenbibliothek</div><h2>Formulare &amp; Dokumente</h2><div class="management-list">${rows||'<div class="empty">Noch keine eigenen Formularvorlagen erstellt.</div>'}</div></section></div>`;
}
async function saveDocumentTemplate(event){
  event.preventDefault();
  if(currentTier()<3||!SUPABASE.client){ showAccessNotice('Formularvorlagen benötigen Tier-3-Berechtigung und eine aktive Supabase-Verbindung.'); return; }
  const title=document.getElementById('templateTitle').value.trim();
  const fields=document.getElementById('templateFields').value.split('\n').map(field=>field.trim()).filter(Boolean);
  const tiers=[...document.querySelectorAll('input[name="templateTier"]:checked')].map(input=>Number(input.value));
  if(!title||fields.length===0||fields.length>20||tiers.length===0){
    showAccessNotice('Bitte Titel, mindestens ein und höchstens 20 Formularfelder sowie mindestens eine Tier-Stufe angeben.'); return;
  }
  const payload={title,description:document.getElementById('templateDescription').value.trim(),fields,available_tiers:tiers,
    keywords:document.getElementById('templateKeywords').value.split('\n').map(item=>item.trim()).filter(Boolean),
    publish_to_kb:document.getElementById('templateKB').checked,
    is_published:document.getElementById('templatePublished').checked,updated_at:new Date().toISOString()};
  const previewPayload={title,description:payload.description,fields,keywords:payload.keywords};
  if(payload.publish_to_kb&&document.querySelector('.management-card-grid form')?.dataset.previewSignature!==JSON.stringify(previewPayload)){
    showAccessNotice('Bitte erstelle oder aktualisiere die Database-KB-Vorschau, bevor du die Vorlage dort veröffentlichst.'); return;
  }
  const editing=DB.documentTemplates.find(item=>item.id===ROUTE.id);
  const result=editing
    ?await SUPABASE.client.from('zfc_document_templates').update(payload).eq('id',editing.id).select('*').single()
    :await SUPABASE.client.from('zfc_document_templates').insert({...payload,created_by:AUTH.profile.id,created_by_name:AUTH.profile.display_name||AUTH.profile.email||''}).select('*').single();
  if(result.error){ console.error('Document template save failed',result.error); showAccessNotice(`Formularvorlage konnte nicht gespeichert werden: ${result.error.message}`); return; }
  const index=DB.documentTemplates.findIndex(item=>item.id===result.data.id);
  if(index<0) DB.documentTemplates.push(result.data); else DB.documentTemplates[index]=result.data;
  syncDocumentTemplateTypes();
  showAccessNotice('Formularvorlage gespeichert.');
  go('document-templates');
}
async function toggleDocumentTemplate(id,published){
  if(currentTier()<3||!SUPABASE.client) return;
  const template=DB.documentTemplates.find(item=>item.id===id);
  if(published&&template?.publish_to_kb){
    showAccessNotice('Diese Vorlage wird auch in der Database KB veröffentlicht. Öffne sie zur Bearbeitung, aktualisiere die Vorschau und veröffentliche sie dort über das Formular.');
    return;
  }
  const result=await SUPABASE.client.from('zfc_document_templates').update({is_published:published,updated_at:new Date().toISOString()}).eq('id',id).select('*').single();
  if(result.error){ console.error('Document template publication update failed',result.error); showAccessNotice(`Veröffentlichungsstatus konnte nicht geändert werden: ${result.error.message}`); return; }
  const index=DB.documentTemplates.findIndex(item=>item.id===id);
  if(index>=0) DB.documentTemplates[index]=result.data;
  syncDocumentTemplateTypes();
  render();
}
function databaseKBItems(){
  const entries=DB.databaseKBEntries.filter(item=>item.is_published||currentTier()>=3).map(item=>({
    id:item.id,type:item.category||'Richtlinie',title:item.title,summary:item.summary||'',
    content:item.content||'',keywords:item.keywords||[],source:'entry'
  }));
  const processes=DB.processDefinitions.filter(item=>item.publish_to_kb||currentTier()>=3&&item.publish_to_kb).map(item=>({
    id:item.id,type:'Prozess',title:item.title,summary:item.purpose||'',content:item.summary||'',
    keywords:item.keywords||[],source:'process',processCode:item.process_code
  }));
  const templates=DB.documentTemplates.filter(item=>item.publish_to_kb||currentTier()>=3&&item.publish_to_kb).map(item=>({
    id:item.id,type:'Fertigformular',title:item.title,summary:item.description||'',
    content:(item.fields||[]).join('\n'),keywords:item.keywords||[],source:'template'
  }));
  return [...entries,...processes,...templates].sort((a,b)=>a.title.localeCompare(b.title,'de'));
}
function filterDatabaseKB(value){
  const query=String(value||'').trim().toLocaleLowerCase('de');
  document.querySelectorAll('[data-kb-search]').forEach(card=>{
    card.hidden=query!==''&&!String(card.dataset.kbSearch||'').toLocaleLowerCase('de').includes(query);
  });
  const empty=document.getElementById('kbNoResults');
  if(empty) empty.hidden=[...document.querySelectorAll('[data-kb-search]')].some(card=>!card.hidden);
}
function pageDatabaseKB(){
  const editing=DB.databaseKBEntries.find(item=>item.id===ROUTE.id)||null;
  const items=databaseKBItems();
  const cards=items.map(item=>{
    const searchText=[item.type,item.title,item.summary,item.content,...item.keywords].join(' ');
    return `<article class="panel database-kb-card" data-kb-search="${esc(searchText)}"><div class="kb-card-heading"><span class="tag">${esc(item.type)}</span>${item.processCode?`<span class="process-catalog-code">${esc(item.processCode)}</span>`:''}</div><h2>${esc(item.title)}</h2>${item.summary?`<p class="kb-summary">${esc(item.summary)}</p>`:''}${item.content?`<div class="kb-content">${nl2br(esc(item.content))}</div>`:''}<div class="kb-keywords">${item.keywords.map(word=>`<span>${esc(word)}</span>`).join('')}</div>${item.source==='process'?`<button class="btn small" onclick="go('process-detail','${esc(item.processCode)}')">Prozess ansehen</button>`:item.source==='template'?'<span class="kb-published-note">Veröffentlichte Formularvorlage</span>':''}</article>`;
  }).join('');
  const managerEditor=currentTier()>=3?`<section class="panel database-kb-editor"><div class="eyebrow">Tier 3 Manager · Wissensredaktion</div><h2>${editing?'KB-Eintrag bearbeiten':'Richtlinie / Wissenseintrag erstellen'}</h2><form onsubmit="saveDatabaseKBEntry(event)">
    <div class="grid cols-2"><div class="field"><label for="kbTitle">Titel</label><input id="kbTitle" required maxlength="160" value="${esc(editing?.title||'')}"></div><div class="field"><label for="kbCategory">Inhaltstyp</label><select id="kbCategory">${[['Richtlinie','Richtlinie'],['Leitfaden','Leitfaden'],['Information','Weitere Information']].map(([value,label])=>`<option value="${value}" ${editing?.category===value?'selected':''}>${label}</option>`).join('')}</select></div></div>
    <div class="field"><label for="kbSummary">Kurzbeschreibung</label><textarea id="kbSummary" rows="2" maxlength="1000">${esc(editing?.summary||'')}</textarea></div>
    <div class="field"><label for="kbContent">Richtlinie / Inhalt</label><textarea id="kbContent" required rows="8" maxlength="20000">${esc(editing?.content||'')}</textarea></div>
    <div class="field"><label for="kbKeywords">Stichwörter (ein Stichwort je Zeile)</label><textarea id="kbKeywords" rows="3" maxlength="2000">${esc((editing?.keywords||[]).join('\n'))}</textarea></div>
    <label class="checkline"><input id="kbPublished" type="checkbox" ${editing?.is_published?'checked':''}> In der Database KB für Mitarbeitende veröffentlichen</label>
    <button class="btn gold" type="button" onclick="previewDatabaseKBEntry()">Vorschau aktualisieren</button><small data-preview-note>Prüfe die Darstellung, bevor du den Eintrag veröffentlichst.</small><div id="databaseKBPreview" class="kb-preview-area" aria-live="polite"></div>
    <div class="form-actions"><button class="btn" type="button" onclick="go('database-kb')">Neuer Eintrag</button><button class="btn primary" type="submit">${editing?'Änderungen speichern':'Eintrag speichern'}</button></div>
  </form><div class="management-list">${DB.databaseKBEntries.map(item=>`<article class="management-list-item"><div><strong>${esc(item.title)}</strong><p>${esc(item.summary||'')}</p><small>${esc(item.category)} · ${item.is_published?'VERÖFFENTLICHT':'ENTWURF'}</small></div><div class="actions"><button class="btn small" onclick="go('database-kb','${esc(item.id)}')">Bearbeiten</button><button class="btn small ${item.is_published?'':'primary'}" onclick="toggleDatabaseKBEntry('${esc(item.id)}',${!item.is_published})">${item.is_published?'Zurückziehen':'Veröffentlichen'}</button></div></article>`).join('')||'<div class="empty">Noch keine eigenen Richtlinien oder KB-Einträge vorhanden.</div>'}</div></section>`:'';
  return `<div class="pagehead"><div><div class="eyebrow">ZFC Racing · Wissensdatenbank</div><h1>Database <b>KB</b></h1><p>Veröffentlichte Richtlinien, Prozessbeschreibungen und fertige Formulare. Suche nach Begriffen oder Stichwörtern, um passende Inhalte zu finden.</p></div><div class="actions">${currentTier()>=3?'<button class="btn" onclick="go(\'process-management\')">Prozesse verwalten</button><button class="btn" onclick="go(\'document-templates\')">Formulare verwalten</button>':''}</div></div>
    <section class="panel database-kb-search"><label for="databaseKBSearch">Database KB durchsuchen</label><input id="databaseKBSearch" type="search" placeholder="Stichwort, Prozess, Richtlinie oder Formular …" oninput="filterDatabaseKB(this.value)"><small>Es werden Titel, Beschreibungen, Inhalte und hinterlegte Stichwörter durchsucht.</small></section>
    ${managerEditor}<div class="database-kb-grid">${cards||'<div class="panel empty">Noch keine Inhalte wurden für die Database KB veröffentlicht.</div>'}</div><p id="kbNoResults" class="empty" hidden>Keine passenden Inhalte gefunden.</p>`;
}
async function saveDatabaseKBEntry(event){
  event.preventDefault();
  if(currentTier()<3||!SUPABASE.client){ showAccessNotice('Nur Tier 3 kann Database-KB-Inhalte erstellen.'); return; }
  const payload={
    title:document.getElementById('kbTitle').value.trim(),category:document.getElementById('kbCategory').value,
    summary:document.getElementById('kbSummary').value.trim(),content:document.getElementById('kbContent').value.trim(),
    keywords:document.getElementById('kbKeywords').value.split('\n').map(item=>item.trim()).filter(Boolean),
    is_published:document.getElementById('kbPublished').checked,updated_at:new Date().toISOString()
  };
  if(!payload.title||!payload.content){ showAccessNotice('Titel und Inhalt sind erforderlich.'); return; }
  const previewPayload={title:payload.title,type:payload.category,summary:payload.summary,content:payload.content,keywords:payload.keywords};
  if(payload.is_published&&document.querySelector('.database-kb-editor form')?.dataset.previewSignature!==JSON.stringify(previewPayload)){
    showAccessNotice('Bitte erstelle oder aktualisiere die Vorschau, bevor du den KB-Eintrag veröffentlichst.'); return;
  }
  const editing=DB.databaseKBEntries.find(item=>item.id===ROUTE.id);
  const result=editing
    ?await SUPABASE.client.from('zfc_database_kb_entries').update(payload).eq('id',editing.id).select('*').single()
    :await SUPABASE.client.from('zfc_database_kb_entries').insert({...payload,created_by:AUTH.profile.id}).select('*').single();
  if(result.error){ console.error('Database KB save failed',result.error); showAccessNotice(`KB-Eintrag konnte nicht gespeichert werden: ${result.error.message}`); return; }
  const index=DB.databaseKBEntries.findIndex(item=>item.id===result.data.id);
  if(index<0) DB.databaseKBEntries.push(result.data); else DB.databaseKBEntries[index]=result.data;
  showAccessNotice('Database-KB-Eintrag gespeichert.');
  go('database-kb');
}
async function toggleDatabaseKBEntry(id,published){
  if(currentTier()<3||!SUPABASE.client) return;
  if(published){
    showAccessNotice('Zum Veröffentlichen bitte den Eintrag bearbeiten, die aktuelle Vorschau prüfen und anschließend im Formular speichern.');
    go('database-kb',id);
    return;
  }
  const result=await SUPABASE.client.from('zfc_database_kb_entries').update({is_published:published,updated_at:new Date().toISOString()}).eq('id',id).select('*').single();
  if(result.error){ console.error('Database KB publication update failed',result.error); showAccessNotice(`Veröffentlichungsstatus konnte nicht geändert werden: ${result.error.message}`); return; }
  const index=DB.databaseKBEntries.findIndex(item=>item.id===id);
  if(index>=0) DB.databaseKBEntries[index]=result.data;
  render();
}
function pageProcessCatalog(){
  const categories=processCatalogCategories().filter(category=>category.processes.length);
  return `<div class="pagehead"><div><div class="eyebrow">Vorgänge · Prozessübersicht</div><h1>Prozesskatalog</h1><p>Der Katalog enthält nur veröffentlichte Manager-Prozesse. Mindeststufe und Freigabeweg werden bei jedem Prozess angezeigt.</p></div><div class="actions"><button class="btn" onclick="go('database-kb')">Database KB</button><button class="btn" onclick="go('dashboard')">← Arbeitsplatz</button></div></div>
    ${categories.map(category=>`<section class="process-catalog-section"><div class="process-catalog-heading"><div><span class="eyebrow">${esc(category.processes.length)} Prozesse</span><h2>${esc(category.name)}</h2></div></div><div class="process-catalog-grid">${category.processes.map(process=>`<article class="process-catalog-card"><div class="process-catalog-code">${esc(process.code)}</div><span class="process-tier-label">${esc(processAudienceLabel(process))}</span><h3>${esc(process.title)}</h3><p>${esc(process.purpose)}</p><div class="process-catalog-actions"><button class="btn small" onclick="go('process-detail','${esc(process.code)}')">Prozess ansehen</button><button class="btn small primary" onclick="go('process-form','${esc(process.code)}')" ${canStartProcess(process.code)?'':'disabled'}>Vorgang anlegen</button></div></article>`).join('')}</div></section>`).join('')||'<section class="panel empty"><b>Noch keine veröffentlichten Prozesse.</b><p>Tier 3 Manager können im Prozessmanagement neue Definitionen erstellen.</p></section>'}`;
}
function pageProcessDetail(code){
  const process=findProcess(code);
  if(!process) return `<div class="panel"><h2>Prozess nicht gefunden</h2><button class="btn" onclick="go('process-catalog')">Zum Prozesskatalog</button></div>`;
  const related=processCatalogCategories().flatMap(category=>category.processes).filter(item=>item.code!==process.code&&item.group===process.group).slice(0,3);
  const fields=PROCESS_FORM_FIELDS[process.group]||PROCESS_FORM_FIELDS.admin;
  return `<div class="pagehead"><div><div class="eyebrow">${esc(process.categoryName)} · Prozess ${esc(process.code)}</div><h1>${esc(process.title)}</h1></div><div class="actions"><button class="btn" onclick="go('process-catalog')">← Prozesskatalog</button>${process.isPublished?`<button class="btn primary" onclick="go('process-form','${esc(process.code)}')">Diesen Prozess starten</button>`:'<span class="tag">Nur KB-Eintrag · keine Prozessanlage</span>'}</div></div>
    <div class="process-detail-grid"><article class="panel process-detail-main"><span class="tag decided">Version 1.0 · Entwurf</span><h2>Zweck &amp; Anwendungsbereich</h2><p>${esc(process.purpose)} ${esc(process.summary)}</p><h2>Auslöser &amp; Voraussetzungen</h2><p>Eröffnung nach Eingang eines nachvollziehbaren Anliegens. Erfasse die erforderlichen Grunddaten, sichere vorhandene Nachweise und prüfe Zuständigkeit sowie mögliche Interessenkonflikte.</p><h2>Zuständigkeiten &amp; Ablauf</h2><ol><li>Eingang dokumentieren und Vollständigkeit der Angaben prüfen.</li><li>Vorgang der zuständigen Abteilung und Bearbeitungsebene zuordnen.</li><li>Belege, Rückfragen und Fristen in der Akte festhalten.</li><li>Prüfung durchführen, erforderliche Freigabe einholen und Ergebnis dokumentieren.</li><li>Abschluss, Mitteilung und Archivierung nachvollziehbar vermerken.</li></ol><h2>Benötigte Unterlagen</h2><ul>${fields.map(field=>`<li>${esc(field.label)}</li>`).join('')}<li>Entscheidungs- oder Abschlussvermerk</li></ul><h2>Fristen &amp; mögliche Ergebnisse</h2><p>Fristen werden je Vorgang festgelegt und in der Akte dokumentiert. Mögliche Ergebnisse: Übernahme, Rückfrage, Weiterleitung, Freigabe, Maßnahme oder begründeter Abschluss.</p></article><aside class="panel process-detail-side"><h2>Verknüpfte Prozesse</h2>${related.map(item=>`<button class="process-related" onclick="go('process-detail','${esc(item.code)}')"><strong>${esc(item.code)} · ${esc(item.title)}</strong><span>Prozess öffnen →</span></button>`).join('')}<h2>Dokumentvorlagen</h2><p>Vorgangsaufnahme · Prüfvermerk · Abschlussvermerk</p><h2>Versionsverlauf</h2><p>Version 1.0 · Arbeitsentwurf · ${fmtDate(today())}</p><button class="btn primary" style="width:100%;margin-top:10px;" onclick="go('process-form','${esc(process.code)}')">Diesen Prozess starten</button></aside></div>`;
}
function setProcessType(input){
  const form=input.form;
  if(!form) return;
  const options=[...form.querySelectorAll('input[name="caseType"]')];
  if(input.checked) options.forEach(option=>{if(option!==input) option.checked=false;});
  const hasSelection=options.some(option=>option.checked);
  options.forEach((option,index)=>{option.required=!hasSelection&&index===0;});
}
function pageProcessForm(code){
  const process=findProcess(code);
  if(!process) return `<div class="panel"><h2>Prozess nicht gefunden</h2><button class="btn" onclick="go('process-catalog')">Zum Prozesskatalog</button></div>`;
  const fields=(PROCESS_FORM_FIELDS[process.group]||PROCESS_FORM_FIELDS.admin).filter(field=>!['event','owner'].includes(field.name));
  return `<div class="pagehead"><div><div class="eyebrow">Vorgangsanlage · ${esc(process.code)}</div><h1>${esc(process.title)}</h1><p>${esc(process.summary)}</p></div><div class="actions"><button class="btn" onclick="go('process-detail','${esc(process.code)}')">← Prozessdetails</button></div></div>
    <form class="panel process-create-form" onsubmit="submitProcessCase(event,'${esc(process.code)}')">
      <div class="process-form-intro"><span class="process-catalog-code">${esc(process.code)}</span><div><h2>Vorgangsdaten erfassen</h2><p>Bitte fülle die Pflichtangaben aus. Der Vorgang wird mit einer neuen STW-Aktennummer gespeichert.</p></div></div>
      <fieldset class="process-kind-picker"><legend>Art des Vorgangs *</legend><p>Wähle eine Option aus. Die Auswahl ist eindeutig, es kann nur eine Art markiert werden.</p><div class="process-kind-options"><label class="process-kind-option"><input type="checkbox" name="caseType" value="steward" required onchange="setProcessType(this)"><span><strong>Steward-Fall</strong><small>Dokumente können von Tier 1 und höher angelegt werden; Entscheidungen bleiben unabhängig prüfpflichtig.</small></span></label><label class="process-kind-option"><input type="checkbox" name="caseType" value="force" onchange="setProcessType(this)"><span><strong>Force-Vorgang</strong><small>In der Akte wird der zusätzliche Dokumentenbereich geöffnet.</small></span></label></div></fieldset>
      <div class="grid cols-2"><div class="field"><label for="pf_event">${process.group==='race'?'Rennen / Veranstaltung':'Vorgangsbereich / Event'} *</label><input id="pf_event" name="event" required maxlength="160" placeholder="z. B. GP Monaco / Saison 2026"></div><div class="field"><label for="pf_priority">Priorität</label><select id="pf_priority" name="priority"><option>Normal</option><option>Wichtig</option><option>Dringend</option></select></div></div>
      <div class="grid cols-2">${fields.map(field=>{const required=PROCESS_REQUIRED_FIELDS[process.group].includes(field.name);return `<div class="field"><label for="pf_${field.name}">${esc(field.label)}${required?' *':''}</label><input id="pf_${field.name}" name="${field.name}" type="text" maxlength="500" placeholder="${esc(field.placeholder)}" ${required?'required':''}></div>`;}).join('')}</div>
      <div class="field"><label for="pf_summary">Sachverhalt / Auftrag / Kurzbeschreibung *</label><textarea id="pf_summary" name="summary" rows="5" required maxlength="5000" placeholder="Beschreibe den Anlass und was im Vorgang bearbeitet werden soll."></textarea></div>
      <div class="grid cols-2"><div class="field"><label for="pf_dueDate">Frist / Zieltermin</label><input id="pf_dueDate" name="dueDate" type="date"></div><div class="field"><label for="pf_owner">Zuständige Bearbeitung</label><input id="pf_owner" name="owner" maxlength="160" value="${esc(AUTH.profile?.display_name||AUTH.profile?.email||'')}" placeholder="Name oder Abteilung"></div></div>
      <div class="form-actions"><button class="btn" type="button" onclick="go('process-detail','${esc(process.code)}')">Abbrechen</button><button class="btn primary" type="submit">Vorgang anlegen</button></div>
    </form>`;
}
async function submitProcessCase(event,code){
  event.preventDefault();
  if(!canStartProcess(code)){
    showAccessNotice(`Der Prozess ${code} ist für Tier ${currentTier()} nicht zur Eröffnung freigegeben. Für eine Aufnahme oder Entscheidung auf der höheren Stufe nutze bitte den vorgesehenen Übergabeprozess.`);
    return;
  }
  const process=findProcess(code);
  const form=event.currentTarget;
  if(!process||!form||!form.reportValidity()) return;
  const values=Object.fromEntries(new FormData(form).entries());
  if(!['steward','force'].includes(values.caseType)){
    showAccessNotice('Bitte wähle „Steward-Fall“ oder „Force-Vorgang“, bevor du die Akte anlegst.');
    return;
  }
  const now=Date.now();
  const stw=nextStw();
  const notes=Object.entries(values).filter(([key,value])=>!['caseType','event','summary','priority','owner','dueDate'].includes(key)&&String(value).trim()).map(([key,value])=>`${key}: ${String(value).trim()}`).join('\n');
  const record={
    id:uid(),stw,season:String(values.season||new Date().getFullYear()),status:'Neu',createdAt:now,updatedAt:now,
    caseType:String(values.caseType),
    league:'ZFC Racing',
    createdById:AUTH.profile?.id||AUTH.session?.user?.id||'',createdByTier:currentTier(),
    event:String(values.event).trim(),sessionType:String(values.session||'Sonstige Session').trim(),incidentLap:String(values.time||'').trim(),
    category:process.categoryName,reportedBy:'Interner Prozess',
    teamInvolved:'',driverInvolved:'',teamAffected:'',driverAffected:'',
    description:String(values.summary).trim(),investigationNotes:notes,evidenceLink:String(values.evidence||values.receipt||values.documents||'').trim(),
    regulationBreach:String(values.rule||'').trim(),hearingHeld:false,decision:DECISIONS[0],decisionDetail:'',
    penaltyPoints:0,licenseStatusAfter:LICENSE_AFTER[0],licenseStatusDetail:'',stewardChairman:'',
    steward2:'',steward3:'',history:[{ts:now,text:`Vorgang nach Prozess ${process.code} eröffnet.`}],
    processCode:process.code,processTitle:process.title,processGroup:process.categoryName,
    processPriority:String(values.priority||'Normal'),processOwner:String(values.owner||'').trim(),
    processDueDate:String(values.dueDate||''),processFields:values,processWorkflow:makeProcessWorkflow(process.code)
  };
  DB.cases.push(record);
  saveKey(KEYS.cases,DB.cases);
  try{
    await persist.cases();
    if(SUPABASE.lastSyncError) throw SUPABASE.lastSyncError;
  }catch(error){
    DB.cases=DB.cases.filter(item=>item.id!==record.id);
    saveKey(KEYS.cases,DB.cases);
    console.error('Prozessakte konnte nicht gespeichert werden',error);
    showAccessNotice(`Prozessakte konnte nicht gespeichert werden. ${error?.message||'Bitte Verbindung und Berechtigungen prüfen.'}`);
    return;
  }
  addCaseActivity(record,`Vorgang nach Prozess ${process.code} angelegt.`);
  go('caseform',record.id);
}

/* ============================= PROZESSE / KNOWLEDGEBASE ============================= */
const PROCESS_TOPICS = [
  {id:'start',title:'Start & Orientierung',summary:'Die wichtigsten Bereiche und die Grundlogik der Anwendung.',intro:'Das Stewards Office ist in Arbeitsbereiche aufgeteilt. Jede Seite hat eine konkrete Aufgabe: erfassen, untersuchen, entscheiden oder dokumentieren.',steps:[['Dashboard öffnen','Offene Akten, Lizenzstatus, Kategorien und zuletzt bearbeitete Fälle zeigen den aktuellen Handlungsbedarf.'],['Seite wählen','Die Navigation links öffnet den Arbeitsbereich. Ein Klick auf einen Fall oder Fahrer führt in die Detailansicht.'],['Änderungen speichern','Formulare werden erst durch den jeweiligen Speichern-Button dauerhaft übernommen.'],['Datenstand prüfen','Bei verbundenem Supabase sehen alle offenen Browser denselben Stand.']],screen:'dashboard'},
  {id:'case',title:'Steward-Akte',summary:'Meldung aufnehmen, Beweise dokumentieren, unabhängige Prüfung anfordern und Entscheidungen versioniert festhalten.',intro:'Eine geöffnete Akte ist zunächst eine Aufnahme oder Prüfung. Bei der Anlage wird zwischen Steward-Fall ohne Dokumentenbereich und Force-Vorgang mit Dokumentenbereich gewählt. Tier 3 kann jeden Prozess eröffnen und Freigaben einschließlich eigener und CEO-pflichtiger Vorgänge direkt dokumentieren.',steps:[['Vorgang eröffnen','Den Prozess passend zum Anliegen auswählen und Steward-Fall oder Force-Vorgang markieren. Tier 1 und Tier 2 folgen ihren Eskalationswegen; Tier 3 kann jeden Prozess eröffnen.'],['Akte vervollständigen','Saison, Event, Beteiligte, objektiven Sachverhalt, Beweise, Regelartikel und Fristen dokumentieren.'],['An die Prüfstufe senden','Tier 1 übergibt zur Tier-2-Prüfung; Tier 2 kann bei fehlender Befugnis an Tier 3 eskalieren. Tier 3 kann Vorgänge direkt freigeben.'],['Unabhängig prüfen','Für Tier 1 und Tier 2 erfolgen Bearbeitung und Freigabe durch unterschiedliche Konten. Tier 3 darf auch eigene Vorgänge und CEO-pflichtige Schritte freigeben.'],['Rückgabe bearbeiten','Bei Ergänzungsbedarf muss die Prüfstelle einen konkreten Arbeitsauftrag mit Grund dokumentieren.'],['Freigabe und Umsetzung dokumentieren','Freigabe, Ablehnung, CEO-Übergabe und nächste Umsetzung werden im Prüfverlauf mit Person, Stufe, Zeitpunkt und Begründung gespeichert.'],['Bericht als PDF ausgeben','Der aktuelle Prüf- oder Übergabevermerk kann aus der Akte als PDF gedruckt werden.']],screen:'case'},
  {id:'cases',title:'Aktenübersicht',summary:'Vorgänge nach Prozess, Prüfstufe, Frist und Freigabestatus priorisieren.',intro:'Die Aktenübersicht ist der Arbeitskorb der Stewards. Filter helfen beim Finden; das Öffnen einer Zeile startet nur die Prüfung.',steps:[['Aktenliste öffnen','STW-Nummer, Prozesskennung, Event, Zuständigkeit und Freigabestatus prüfen.'],['Suchen und filtern','Suchfeld, Status, Team und Kategorie kombinieren, um offene Fälle zu finden.'],['Detail öffnen','Eine Tabellenzeile öffnet die Akte, verändert aber nichts.'],['Zuständigkeit beachten','Übergaben, unabhängige Freigaben und begründete Rückgaben werden direkt in der Akte protokolliert.']],screen:'cases'},
  {id:'drivers',title:'Fahrer & Lizenzen',summary:'Fahrerakten pflegen, Strafpunkte prüfen und Lizenzen verwalten.',intro:'Die Fahrerakte verbindet Stammdaten, Lizenz, Strafpunkte, verknüpfte Steward-Akten und Transferhistorie.',steps:[['Fahrer suchen','Nach Name, Team oder Lizenzstatus filtern.'],['Fahrerakte öffnen','Persönliche Daten, Sim-Racing-Profil und bisherige Fälle prüfen.'],['Lizenz erteilen','Reglement-Akzeptanz prüfen, dann Lizenz erteilen und Dokument erzeugen.'],['Status ändern','Aussetzen, Entziehen oder Reaktivieren mit dokumentiertem Grund durchführen.'],['Aktenhistorie prüfen','Strafpunkte stammen aus entschiedenen oder archivierten Akten.']],screen:'drivers'},
  {id:'teams',title:'Teams & Aufstellung',summary:'Teams, Fahreraufstellungen und Lizenzstatus übersichtlich kontrollieren.',intro:'Die Teamseite zeigt die aktuelle Aufstellung. Änderungen an Fahrern erfolgen über Fahrerakte oder Transfers.',steps:[['Teamübersicht öffnen','Aufstellung, Lizenzstatus und Fallanzahl je Team sehen.'],['Fahrer prüfen','Einen Fahrer anklicken, um seine vollständige Akte zu öffnen.'],['Teamdaten verwalten','Neue Teams und Grunddaten in Verwaltung pflegen.'],['Aufstellung nachvollziehen','Teamwechsel ausschließlich über den Transferprozess dokumentieren.']],screen:'teams'},
  {id:'transfers',title:'Transfers',summary:'Teamwechsel nachvollziehbar erfassen, ohne die Historie zu verlieren.',intro:'Ein Transfer ändert die aktuelle Teamzuordnung und legt gleichzeitig einen Historieneintrag an.',steps:[['Fahrer auswählen','Der aktuelle Verein wird als Ausgangspunkt verwendet.'],['Zielteam setzen','Neues Team, Datum und klare Notiz zum Wechsel eintragen.'],['Transfer speichern','„Transfer eintragen“ aktualisiert Fahrer und Historie.'],['Nachkontrolle','Fahrerakte und Teamaufstellung prüfen.']],screen:'transfers'},
  {id:'finance',title:'Finanzen',summary:'Teamkonten, Rennkosten, Einnahmen und geplante Zahlungen führen.',intro:'Die Finanzseite arbeitet mit Teamkonten und einem Journal. Jede Buchung braucht Betrag, Datum, Kategorie und Beschreibung.',steps:[['Teamkonto öffnen','Kontostand, Einnahmen, Ausgaben und Fahrer eines Teams prüfen.'],['Buchung erfassen','Art, Betrag, Datum, Rennen, Kategorie, Beschreibung, Empfänger und Status ausfüllen.'],['Zahlung prüfen','Geplante Ausgaben vor „Jetzt bezahlen“ kontrollieren.'],['Journal kontrollieren','Nach Team filtern und Status sowie Gegenbuchungen prüfen.']],screen:'finance'},
  {id:'rules',title:'Regelwerk nutzen',summary:'Regelstellen finden und in der Akte eindeutig referenzieren.',intro:'Das Regelwerk ist die fachliche Grundlage. Nutze es während der Untersuchung, bevor du eine Entscheidung formulierst.',steps:[['Kapitel öffnen','Im Regelwerk links den passenden Kapitel-Tab wählen.'],['Sachverhalt abgleichen','Kontrolle, Überlappung, Racing Space, Vermeidbarkeit und Auswirkungen prüfen.'],['Regel referenzieren','Kapitel- oder Artikelreferenz in „Klarer Regelverstoß“ übernehmen.'],['Begründung formulieren','Sachverhalt, Beweise und Strafrahmen logisch verbinden.']],screen:'rules'},
  {id:'manage',title:'Verwaltung & Daten',summary:'Stammdaten, Integrationen, Freigabelinks und Backups sicher bedienen.',intro:'Die Verwaltung wirkt auf den gemeinsamen Datenbestand. Änderungen deshalb bewusst und nachvollziehbar durchführen.',steps:[['Bereich auswählen','Akten, Fahrer, Teams, Transfers, Finanzen, Integrationen oder Backup wählen.'],['Supabase verbinden','Projekt-URL und anon-Key eintragen, wenn der Live-Datenbestand genutzt werden soll.'],['Discord konfigurieren','Akten- und Finanz-Webhook getrennt hinterlegen und testen.'],['Backup erstellen','Regelmäßig den gesamten Datenbestand als JSON exportieren.']],screen:'manage'}
];
let PROCESS_TOPIC='start';
function setProcessTopic(id){ PROCESS_TOPIC=id; render(); window.scrollTo(0,0); }
function processScreenshot(type){
  const side=['Dashboard','Neue Akte','Alle Akten','Fahrer','Teams','Transfers','Finanzen','Regelwerk','Verwaltung'];
  const active={dashboard:'Dashboard',case:'Neue Akte',cases:'Alle Akten',drivers:'Fahrer',teams:'Teams',transfers:'Transfers',finance:'Finanzen',rules:'Regelwerk',manage:'Verwaltung'}[type]||'Dashboard';
  let content='<h4>Dashboard</h4><div class="ui-shot-boxes"><div class="ui-shot-box"><b>0</b><small>Akten gesamt</small></div><div class="ui-shot-box"><b>0</b><small>Offen</small></div><div class="ui-shot-box"><b>0</b><small>Lizenzen</small></div></div><div class="ui-shot-line"></div><span class="ui-shot-callout">Hier beginnt die Übersicht</span>';
  if(type==='case') content='<h4>Steward-Fall</h4><div class="ui-shot-form"><div class="ui-shot-input">Grand Prix / Event</div><div class="ui-shot-input">Session</div><div class="ui-shot-input">Team / Fahrer</div><div class="ui-shot-input">Kategorie</div></div><span class="ui-shot-button">Akte anlegen</span><span class="ui-shot-callout" style="top:92px;">Akte anlegen = noch keine Entscheidung</span>';
  if(type==='cases') content='<h4>Alle Akten</h4><div class="ui-shot-form"><div class="ui-shot-input">Suche</div><div class="ui-shot-input">Status: Offen</div></div><div class="ui-shot-table"><div></div><div></div><div></div><div></div></div><span class="ui-shot-callout" style="top:72px;">Zeile öffnen = prüfen, nicht entscheiden</span>';
  if(type==='drivers') content='<h4>Fahrer</h4><div class="ui-shot-boxes"><div class="ui-shot-box"><b>12</b><small>Aktiv</small></div><div class="ui-shot-box"><b>8/12</b><small>Strafpunkte</small></div><div class="ui-shot-box"><b>4</b><small>Akten</small></div></div><div class="ui-shot-table"><div></div><div></div><div></div></div><span class="ui-shot-callout">Fahrerzeile öffnet die Lizenzakte</span>';
  if(type==='finance') content='<h4>Finanzen</h4><div class="ui-shot-boxes"><div class="ui-shot-box"><b>€ 0</b><small>Kontostand</small></div><div class="ui-shot-box"><b>€ 0</b><small>Einnahmen</small></div><div class="ui-shot-box"><b>€ 0</b><small>Ausgaben</small></div></div><span class="ui-shot-button">Buchung speichern</span><span class="ui-shot-callout">Betrag und Status prüfen</span>';
  if(type==='rules') content='<h4>Sportregelwerk</h4><div class="ui-shot-line gold"></div><div class="ui-shot-line"></div><div class="ui-shot-table"><div></div><div></div><div></div></div><span class="ui-shot-callout">Kapitel auswählen und referenzieren</span>';
  if(type==='manage') content='<h4>Verwaltung</h4><div class="ui-shot-form"><div class="ui-shot-input">Akten</div><div class="ui-shot-input">Integrationen</div><div class="ui-shot-input">Daten &amp; Backup</div><div class="ui-shot-input">Finanzen</div></div><span class="ui-shot-button">Speichern</span><span class="ui-shot-callout">Globale Einstellungen bewusst speichern</span>';
  if(type==='teams') content='<h4>Teams — Saison 2026</h4><div class="ui-shot-boxes"><div class="ui-shot-box"><b>Team A</b><small>4 Fahrer</small></div><div class="ui-shot-box"><b>Team B</b><small>3 Fahrer</small></div><div class="ui-shot-box"><b>Team C</b><small>2 Fahrer</small></div></div><span class="ui-shot-callout">Aufstellung und Lizenzstatus prüfen</span>';
  if(type==='transfers') content='<h4>Neuer Transfer</h4><div class="ui-shot-form"><div class="ui-shot-input">Fahrer wählen</div><div class="ui-shot-input">Neues Team</div><div class="ui-shot-input">Datum</div><div class="ui-shot-input">Notiz</div></div><span class="ui-shot-button">Transfer eintragen</span><span class="ui-shot-callout">Teamwechsel und Historie speichern</span>';
  return `<div class="ui-shot"><div class="ui-shot-head"><i></i><i></i><i></i><span>ZFC Racing — Stewards Office</span></div><div class="ui-shot-body"><div class="ui-shot-side"><b>ZFC RACING</b>${side.map(item=>`<span class="${item===active?'on':''}">${item}</span>`).join('')}</div><div class="ui-shot-content">${content}</div></div></div>`;
}
function pageProcesses(){
  const topic=PROCESS_TOPICS.find(item=>item.id===PROCESS_TOPIC)||PROCESS_TOPICS[0];
  const approval=topic.id==='case'||topic.id==='cases';
  return `<div class="pagehead"><div><div class="eyebrow">Knowledgebase · Bedienung &amp; Abläufe</div><h1>Prozesse</h1></div><div class="actions"><button class="btn gold" onclick="go('caseform')">Neue Akte öffnen</button><button class="btn" onclick="go('rulebook')">Regelwerk öffnen</button></div></div><div class="process-gate"><h2>Freigaberegel für Steward-Akten</h2><p><strong>Eine Akte öffnen ist nicht dasselbe wie eine Entscheidung setzen.</strong> Öffnen dient Prüfung und Dokumentation. Vor Status, Entscheidung, Strafpunkten oder Lizenzfolge holst du im zuständigen Discord-Kanal das ausdrückliche Okay ein und dokumentierst es in den Untersuchungsnotizen.</p></div><div class="knowledge-layout"><nav class="knowledge-nav" aria-label="Prozessbereiche">${PROCESS_TOPICS.map((item,index)=>`<button class="${item.id===topic.id?'active':''}" onclick="setProcessTopic('${item.id}')"><span class="nav-no">${String(index+1).padStart(2,'0')}</span><span>${esc(item.title)}</span></button>`).join('')}</nav><main class="knowledge-main"><section class="guide-hero"><div class="eyebrow" style="margin:0 0 5px;">Guide ${String(PROCESS_TOPICS.indexOf(topic)+1).padStart(2,'0')} / ${PROCESS_TOPICS.length}</div><h2>${esc(topic.title)}</h2><p>${esc(topic.intro)}</p></section><div class="guide-grid"><section class="guide-card"><h3>Worum geht es?</h3><p>${esc(topic.summary)}</p></section><section class="guide-card"><h3>Merksatz</h3><p>${approval?'Prüfen und dokumentieren ist erlaubt. Entscheiden erst nach Discord-Freigabe.':'Arbeite vom Überblick zur Detailansicht und speichere Änderungen bewusst.'}</p></section></div><section class="panel"><h2>Schritt für <b>Schritt</b></h2><div class="guide-steps">${topic.steps.map(step=>`<div class="guide-step"><div><strong>${esc(step[0])}</strong><span>${esc(step[1])}</span></div></div>`).join('')}</div></section><section class="panel"><h2>Ansicht mit <b>Orientierung</b></h2><p style="color:var(--grey);font-size:13px;margin:-3px 0 14px;">Die Markierung zeigt, wo du in diesem Bereich zuerst hinschauen oder klicken solltest.</p>${processScreenshot(topic.screen)}</section>${approval?'<section class="panel" style="border-color:#6a4d1b;"><h2>Vor jeder <b>Entscheidung</b></h2><div class="guide-steps"><div class="guide-step"><div><strong>Discord-Kanal öffnen</strong><span>Zuständige Person oder zuständiges Gremium anhand von Rennen und Akte bestimmen.</span></div></div><div class="guide-step"><div><strong>Okay einholen</strong><span>„Akte gesehen“ oder „bitte prüfen“ ist keine Entscheidungsfreigabe.</span></div></div><div class="guide-step"><div><strong>Freigabe dokumentieren</strong><span>Discord-Name, Zeitpunkt und Referenz in den Untersuchungsnotizen festhalten.</span></div></div><div class="guide-step"><div><strong>Entscheidung speichern</strong><span>Erst danach Entscheidung, Punkte, Lizenzstatus und Begründung eintragen.</span></div></div></div></section>':''}</main></div>`;
}

/* ============================= CFC ESPORT MANAGEMENT ============================= */
let ESPORT_SLIDE=0;
let ESPORT_TRANSITION='next';
const ESPORT_SLIDES=[
  {kicker:'01 · Opening · 4 min',title:'Willkommen im CFC Esport Team',lead:'Von der ersten Runde zur professionellen Rennstruktur. Heute definieren wir Anspruch, Weg und Verantwortung eines CFC-Fahrers.',columns:[['Heute im Fokus',['Santo Barbosa · Teamleitung und Vision','CFC Esport Identität und European Championship Qualification','Der Weg durch Auswahl, Ausbildung und Bewertung']],['Leitgedanke',['Performance ist reproduzierbar.','Professionalität beginnt vor dem Start.','Jede Runde ist ein Datensatz.']]]},
  {kicker:'02 · Identität · 6 min',title:'Wer wir sind',lead:'CFC Esport verbindet Wettbewerb, Entwicklung und klare Standards zu einer belastbaren Teamkultur.',columns:[['Unser Anspruch',['Schnelle, kontrollierte und faire Fahrer','Technische Neugier und ehrliche Analyse','Kommunikation ohne Ego, Entscheidungen mit Daten']],['Unsere Richtung',['European Championship Qualification','Ein Team, ein System, ein gemeinsamer Maßstab','Langfristige Entwicklung statt kurzfristiger Glanz']]]},
  {kicker:'03 · Auswahl · 7 min',title:'9 Wochen. Ein klares Signal.',lead:'Das Auswahl- und Ausbildungsprogramm prüft nicht nur Pace. Es zeigt, wer lernen, liefern und unter Druck gemeinsam arbeiten kann.',timeline:[['W1–3','Baseline, Qualifying, Datenaufnahme'],['W4–6','Race Pace, Racecraft, Strategie'],['W7–9','Pressure, Teamarbeit, Final Assessment']]},
  {kicker:'04 · Action Days · 8 min',title:'Training Center / Action Days',lead:'Konstanz entsteht durch einen festen Rhythmus. Im CFC Training Center wird jede Woche gemeinsam trainiert, analysiert und in konkrete nächste Schritte übersetzt.',columns:[['Wochenrhythmus',['3 Trainingseinheiten pro Woche','2 Analyse-Termine pro Woche','Trainingsstart immer um 19:00 Uhr','Training von 19:00 bis 21:00 Uhr']],['Ablauf & Betreuung',['Jede Trainingseinheit beginnt mit einem 15-Minuten-Briefing','Die Analyse übernimmt grundsätzlich ein Coach','Bei Bedarf kommt der Coach direkt auf dich zu und bespricht die Auswertung mit dir','Falls kein Coach verfügbar ist, übernimmt der General Manager des CFC Esport Teams die Analyse']],],closing:true},
  {kicker:'05 · Performance · 8 min',title:'Schnell sein ist ein System',lead:'Die CFC Esport Line übersetzt rohe Geschwindigkeit in wiederholbare Rennleistung.',columns:[['On-Track',['Qualifying: eine Runde aufbauen und ausführen','Race Pace: Reifenfenster und Rhythmus halten','Racecraft: Raum, Timing und Überholentscheidungen']],['Engineering',['Setup-Basics und technische Rückmeldung','Reifenmanagement und Strategie','Datenanalyse aus Telemetrie und Vergleichsläufen']]]},
  {kicker:'06 · Daten · 6 min',title:'Jede Runde erklärt etwas',lead:'Wir bewerten nicht nur die schnellste Zeit. Wir suchen Ursache, Muster und den nächsten messbaren Schritt.',columns:[['Wir lesen',['Linien, Bremsdruck, Throttle und Minimum Speed','Konsistenz über Stints und Bedingungen','Delta zum Referenzfahrer']],['Wir handeln',['Hypothese formulieren','Eine Variable verändern','Ergebnis prüfen und dokumentieren']]]},
  {kicker:'07 · Racecraft · 7 min',title:'Rennen werden im Verkehr entschieden',lead:'Kontrolle, Übersicht und Entscheidungsqualität machen aus Pace ein Ergebnis.',columns:[['Im Zweikampf',['Racing Space erkennen und respektieren','Angriff mit realistischem Exit planen','Vorteile fair zurückgeben']],['Im Stint',['Verkehr lesen und Risiken priorisieren','Reifen schützen, ohne Tempo zu verlieren','Strategie mit dem Race Engineer synchronisieren']]]},
  {kicker:'08 · Pressure · 6 min',title:'Druck ist Teil der Aufgabe',lead:'Mentaltraining bedeutet nicht, Druck wegzudenken. Es bedeutet, unter Druck den Prozess zu behalten.',columns:[['Vor dem Start',['Briefing, Zielbild, Plan B','Ritual und Fokus statt Last-Minute-Chaos','Fehler als Information einordnen']],['Nach der Session',['Kurz und ehrlich debriefen','Verantwortung übernehmen','Konkrete nächste Aktion festlegen']]]},
  {kicker:'09 · Professionalität · 6 min',title:'Off-Track ist On-Track',lead:'Anwesenheit, Vorbereitung, Kommunikation und Media-Verhalten sind Teil des Fahrerprofils.',columns:[['Teamstandard',['Pünktlich zu Briefings und Tests','Klare Statusmeldungen an Coaches','Respektvoller Umgang mit Team und Gegnern']],['Außenwirkung',['CFC Branding konsistent verwenden','Media-Anfragen zuverlässig bedienen','Keine vertraulichen Daten veröffentlichen']]]},
  {kicker:'10 · Testsystem · 7 min',title:'So wird Leistung bewertet',lead:'Ein transparenter Testprozess verbindet objektive Daten mit beobachtbarem Verhalten.',columns:[['Bewertungsfelder',['Qualifying Pace und Stint-Konsistenz','Racecraft und Regelverständnis','Technische Kommunikation und Lernkurve']],['Bewertungslogik',['Daten · Beobachtung · Debrief','Mehrere Sessions statt Einzelergebnis','Potenzial zählt, aber Standards gelten sofort']]]},
  {kicker:'11 · Teamstruktur · 6 min',title:'Jede Rolle hält das Auto auf Kurs',lead:'Gute Performance entsteht, wenn Zuständigkeiten klar sind und Informationen rechtzeitig ankommen.',columns:[['Im Team',['Team Lead · Richtung und Entscheidungen','Coach · Entwicklung und Feedback','Race Engineer · Setup, Daten und Strategie']],['Beim Fahrer',['Fahrer · Ausführung und Rückmeldung','Media · Repräsentation und Content','Alle · Vorbereitung, Respekt, Verbindlichkeit']]]},
  {kicker:'12 · Rennwochenende · 7 min',title:'Der Ablauf ist unser Vorteil',lead:'Ein wiederholbarer Rennwochenend-Ablauf reduziert Unsicherheit und schafft Raum für Performance.',timeline:[['Vorbereitung','Attendance, Technikcheck, Briefing'],['Session','Qualifying, Strategie, Kommunikation'],['Nachbereitung','Debrief, Daten, Action Items']]},
  {kicker:'13 · Abschluss · 8 min',title:'Esport Ready',lead:'Die Auswahl endet nicht mit einem Ergebnis. Sie endet mit einer Entscheidung, wer bereit ist, den CFC-Standard jeden Tag zu vertreten.',columns:[['Ready bedeutet',['Pace mit Konsistenz','Racing mit Kontrolle','Feedback mit Offenheit','Professionalität ohne Ausnahme']],['Der nächste Schritt',['Final Assessment abschließen','Entwicklungsplan vereinbaren','Gemeinsam Richtung European Championship arbeiten']],],closing:true}
];
function setEsportSlide(index){ ESPORT_TRANSITION=index<ESPORT_SLIDE?'prev':'next'; ESPORT_SLIDE=Math.max(0,Math.min(ESPORT_SLIDES.length-1,index)); render(); window.scrollTo(0,0); }
function pageEsport(){
  return `<div class="pagehead"><div><div class="eyebrow">CFC Racing · Performance Division</div><h1>CFC Esport Management</h1></div><div class="actions"><a class="btn" href="CFC%20ESPORT%20DIVISION.pdf" target="_blank" rel="noopener">Reglement PDF</a><button class="btn gold" onclick="go('esport','presentation')">Opening starten</button></div></div>
  <section class="esport-hero"><div class="esport-kicker">CFC ESPORT TEAM · 2026 PROGRAMM</div><h2>Built for <span>race day.</span></h2><p>Die Management-Zentrale für Fahrerentwicklung, Auswahl und Rennperformance. Öffne das fertige 90-Minuten-Deck direkt aus dieser Seite und führe neue Fahrer durch die CFC-Vision.</p><div class="esport-actions"><button class="btn primary" onclick="go('esport','presentation')">Präsentation öffnen · 90 min</button><button class="btn" onclick="go('teams')">Teamaufstellung ansehen</button></div></section>
  <div class="esport-status"><span class="tag">European Championship Path</span><span class="tag">9-Wochen-Auswahl</span><span class="tag">Driver Development</span><span class="tag">Live Management Link</span></div>
  <div class="esport-grid"><article class="esport-card"><div class="card-index">01 / MISSION</div><h3>European Championship</h3><p>Ein gemeinsamer Zielpunkt für Pace, Struktur und langfristige Fahrerentwicklung.</p></article><article class="esport-card"><div class="card-index">02 / METHOD</div><h3>Performance System</h3><p>Qualifying, Race Pace, Racecraft, Reifen, Setup, Telemetrie und Strategie in einem Ablauf.</p></article><article class="esport-card"><div class="card-index">03 / STANDARD</div><h3>Esport Ready</h3><p>Bewertet werden Leistung, Lernkurve, Kommunikation, Disziplin und professionelles Auftreten.</p></article></div>
  <section class="panel"><h2>Auswahl- und Ausbildungsprogramm</h2><div class="esport-program"><div><b>WOCHE 01–03</b><span>Baseline · Qualifying · Datenaufnahme</span></div><div><b>WOCHE 04–06</b><span>Race Pace · Racecraft · Strategie</span></div><div><b>WOCHE 07–09</b><span>Pressure · Teamwork · Final Assessment</span></div></div></section>
  <div class="esport-tools"><button class="esport-tool" onclick="go('esport-drivers')"><span class="tool-no">01 / DRIVER ROOM</span><b>Esport-Fahrer erfassen</b><span>Professionelles Profil, Coaching-Ziele, Verfügbarkeit, Telemetrie und Entwicklungsschwerpunkte.</span></button><button class="esport-tool" onclick="go('esport-setup')"><span class="tool-no">02 / ENGINEERING</span><b>F1 26 Setup Lab</b><span>Alle Setup-Einstellungen verwalten und pro Strecke als Setup speichern.</span></button><button class="esport-tool" onclick="go('esport','presentation')"><span class="tool-no">03 / TEAM OPENING</span><b>Fahrer-Präsentation</b><span>Das 90-Minuten-Opening für neue Fahrer direkt aus der Management-Zentrale starten.</span></button></div>
  <section class="panel"><h2>Management <b>Navigation</b></h2><div class="grid cols-3"><button class="btn" onclick="go('esport-drivers')">Esport-Fahrer öffnen</button><button class="btn" onclick="go('esport-setup')">Setup Lab öffnen</button><button class="btn" onclick="go('processes')">Prozesse &amp; Standards</button></div></section>`;
}
function pageEsportPresentation(){
  const slide=ESPORT_SLIDES[ESPORT_SLIDE]||ESPORT_SLIDES[0];
  const columns=slide.columns?.map(([heading,items])=>`<div><h3>${heading}</h3><ul>${items.map(item=>`<li>${item}</li>`).join('')}</ul></div>`).join('')||'';
  const timeline=slide.timeline?`<div class="slide-timeline">${slide.timeline.map(([heading,text])=>`<div><b>${heading}</b><span>${text}</span></div>`).join('')}</div>`:'';
  return `<div class="presentation-shell"><div class="presentation-top"><div><div class="eyebrow">CFC Esport Team · Fahrer-Opening</div><h1>Team Presentation</h1></div><div class="actions"><button class="btn" onclick="go('esport')">← Management</button><button class="btn gold" onclick="window.print()">Deck drucken / PDF</button></div></div><div class="presentation-slide slide-transition-${ESPORT_TRANSITION}"><div class="slide-no">${slide.kicker}</div><h2>${slide.title}</h2><p class="lead">${slide.lead}</p>${columns}${timeline}${slide.closing?'<div class="esport-status" style="margin-top:30px;"><span class="tag">CFC Esport Ready</span><span class="tag">Next stop: European Championship</span></div>':''}</div><div class="presentation-progress"><span style="width:${((ESPORT_SLIDE+1)/ESPORT_SLIDES.length)*100}%"></span></div><div class="presentation-top" style="margin-top:14px;"><span class="slide-count">FOLIE ${String(ESPORT_SLIDE+1).padStart(2,'0')} / ${String(ESPORT_SLIDES.length).padStart(2,'0')} · ca. 90 MINUTEN</span><div class="actions"><button class="btn" onclick="setEsportSlide(${ESPORT_SLIDE-1})" ${ESPORT_SLIDE===0?'disabled':''}>← Zurück</button><button class="btn primary" onclick="setEsportSlide(${ESPORT_SLIDE+1})" ${ESPORT_SLIDE===ESPORT_SLIDES.length-1?'disabled':''}>Weiter →</button></div></div></div>`;
}

const ESPORT_TRACKS=['Bahrain','Saudi-Arabien','Australien','Japan','China','Miami','Emilia-Romagna','Monaco','Kanada','Spanien','Österreich','Großbritannien','Belgien','Ungarn','Niederlande','Italien','Aserbaidschan','Singapur','USA (Austin)','Mexiko','Brasilien','Las Vegas','Katar','Abu Dhabi'];
const SETUP_FIELDS=[
  ['Aerodynamik','Frontflügel'],['Aerodynamik','Heckflügel'],
  ['Getriebe','Differenzial On-Throttle'],['Getriebe','Differenzial Off-Throttle'],['Getriebe','Motorbremse'],
  ['Geometrie','Sturz vorne'],['Geometrie','Sturz hinten'],['Geometrie','Spur vorne'],['Geometrie','Spur hinten'],
  ['Aufhängung','Federung vorne'],['Aufhängung','Federung hinten'],['Aufhängung','Stabilisator vorne'],['Aufhängung','Stabilisator hinten'],['Aufhängung','Fahrhöhe vorne'],['Aufhängung','Fahrhöhe hinten'],
  ['Bremsen','Bremsdruck'],['Bremsen','Bremsbalance vorne'],
  ['Reifen','Reifendruck vorne links'],['Reifen','Reifendruck vorne rechts'],['Reifen','Reifendruck hinten links'],['Reifendruck hinten rechts']
];
let ESPORT_PROFILE_TRACK=ESPORT_TRACKS[0];
function esportProfile(driver){ return driver.esportProfile||{}; }
function esportTrackAnalysis(driver){ return esportProfile(driver).trackAnalysis?.[ESPORT_PROFILE_TRACK]||{}; }
function pageEsportDrivers(){
  const rows=DB.drivers.slice().sort((a,b)=>driverName(a).localeCompare(driverName(b))).map(d=>{const p=esportProfile(d);return `<div class="profile-row" onclick="go('esport-driverform','${d.id}')"><div><strong>${esc(driverName(d)||'Unbenannter Fahrer')}</strong><span>${esc(teamById(d.teamId)?.name||'Ohne Team')} · ${esc(p.role||'Fahrer')} · Coach: ${esc(p.coach||'offen')}</span></div><span>${esc(p.status||'Assessment')}</span></div>`;}).join('');
  const active=DB.drivers.filter(d=>esportProfile(d).status==='Aktiv').length;
  return `<div class="pagehead"><div><div class="eyebrow">CFC Esport · Driver Room</div><h1>Esport-Fahrer</h1></div><div class="actions"><button class="btn" onclick="go('esport')">← Management</button><button class="btn primary" onclick="go('esport-driverform')">+ Fahrer erfassen</button></div></div><div class="esport-metric-grid"><div class="esport-metric"><b>${DB.drivers.length}</b><span>Profile gesamt</span></div><div class="esport-metric"><b>${active}</b><span>Aktiv im Team</span></div><div class="esport-metric"><b>${DB.drivers.filter(d=>esportProfile(d).coach).length}</b><span>Mit Coach</span></div><div class="esport-metric"><b>${DB.esportSetups.length}</b><span>Gespeicherte Setups</span></div><div class="esport-metric"><b>24</b><span>Strecken</span></div></div><div class="panel"><h2>Fahrer <b>Directory</b></h2><p style="color:var(--grey);font-size:13px;margin-top:-4px;">Jede Fahrerakte verbindet Stammdaten, Coaching, Telemetrie, Zielwerte und Streckenanalysen.</p><div class="profile-list">${rows||'<div class="empty"><b>Noch keine Fahrerprofile</b>Lege den ersten CFC-Esport-Fahrer an.</div>'}</div></div>`;
}
function pageEsportDriverForm(existing){
  const d=existing||{id:null,firstName:'',lastName:'',number:'',nationality:'',teamId:DB.teams[0]?.id||'',platform:PLATFORMS[0],simId:'',photoUrl:''};
  const p=esportProfile(d), a=esportTrackAnalysis(d), isNew=!existing;
  const analysis=p.trackAnalysis||{};
  return `<div class="pagehead"><div><div class="eyebrow">CFC Esport · Coaching &amp; Datenanalyse</div><h1>${isNew?'Neues Esport-Profil':esc(driverName(d))}</h1></div><div class="actions"><button class="btn" onclick="go('esport-drivers')">← Fahrerübersicht</button><button class="btn gold" onclick="go('esport-setup')">Setup Lab</button></div></div><div class="panel"><div class="esport-profile-head"><div class="esport-profile-id"><div class="driverface">${d.photoUrl?`<img src="${esc(d.photoUrl)}" alt="${esc(driverName(d))}">`:esc((d.firstName?.[0]||'')+(d.lastName?.[0]||'—'))}</div><div><h2>${esc(driverName(d)||'Neuer Fahrer')}</h2><p>${esc(teamById(d.teamId)?.name||'Team auswählen')} · ${esc(p.role||'Esport-Fahrer')} · Profilstatus: ${esc(p.status||'Assessment')}</p></div></div><div class="esport-profile-actions">${!isNew?`<button class="btn small" onclick="go('driverform','${d.id}')">Allgemeine Fahrerakte</button>`:''}<button class="btn small" onclick="printDriverProfile('${d.id||''}')">Profil drucken</button></div></div><div class="sectiontitle">Fahrerprofil</div><div class="grid cols-3"><div class="field"><label>Vorname</label><input id="e_firstName" type="text" value="${esc(d.firstName)}"></div><div class="field"><label>Nachname</label><input id="e_lastName" type="text" value="${esc(d.lastName)}"></div><div class="field"><label>Startnummer</label><input id="e_number" type="text" value="${esc(d.number)}"></div><div class="field"><label>Nationalität</label><input id="e_nationality" type="text" value="${esc(d.nationality)}"></div><div class="field"><label>Team</label><select id="e_teamId">${teamOptions(d.teamId,false)}</select></div><div class="field"><label>Plattform</label><select id="e_platform">${selectOptions(PLATFORMS,d.platform||PLATFORMS[0])}</select></div><div class="field"><label>Sim-Racing-Handle</label><input id="e_simId" type="text" value="${esc(d.simId)}"></div><div class="field"><label>Foto-URL</label><input id="e_photoUrl" type="url" value="${esc(d.photoUrl)}" placeholder="https://…"></div><div class="field"><label>Profilstatus</label><select id="e_status">${selectOptions(['Assessment','Aktiv','Reserve','Pausiert'],p.status||'Assessment')}</select></div><div class="field"><label>Rolle</label><input id="e_role" type="text" value="${esc(p.role||'Esport-Fahrer')}" placeholder="z. B. Qualifying Driver"></div><div class="field"><label>Coach</label><input id="e_coach" type="text" value="${esc(p.coach||'')}" placeholder="Coach / Race Engineer"></div><div class="field"><label>Verfügbarkeit</label><input id="e_availability" type="text" value="${esc(p.availability||'')}" placeholder="z. B. Di/Do ab 19:00"></div></div><div class="grid cols-2"><div class="field"><label>Fahrerziel</label><textarea id="e_goal" class="analysis-note" placeholder="z. B. European Championship Qualification …">${esc(p.goal||'')}</textarea></div><div class="field"><label>Entwicklungsschwerpunkte</label><textarea id="e_focus" class="analysis-note" placeholder="z. B. Reifenmanagement, Racecraft …">${esc(p.focus||'')}</textarea></div></div><button class="btn primary" onclick="saveEsportDriver('${d.id||''}')">Esport-Profil speichern</button></div><div class="esport-analysis-grid"><section class="panel"><h2>Coaching <b>Board</b></h2><div class="field"><label>Aktuelle Stärke</label><textarea id="e_strengths" class="analysis-note">${esc(p.strengths||'')}</textarea></div><div class="field"><label>Coach-Notizen</label><textarea id="e_coachNotes" class="analysis-note">${esc(p.coachNotes||'')}</textarea></div><div class="field"><label>Nächste Coaching-Aktion</label><textarea id="e_nextAction" class="analysis-note">${esc(p.nextAction||'')}</textarea></div></section><section class="panel"><h2>Strecken <b>Analyse</b></h2><div class="field"><label>Strecke</label><select onchange="setEsportAnalysisTrack(this.value)">${ESPORT_TRACKS.map(track=>`<option ${track===ESPORT_PROFILE_TRACK?'selected':''}>${esc(track)}</option>`).join('')}</select></div><div class="grid cols-2"><div class="field"><label>Bestzeit / Zielzeit</label><input id="e_bestLap" type="text" value="${esc(a.bestLap||'')}" placeholder="1:32.450"></div><div class="field"><label>Race Pace</label><input id="e_racePace" type="text" value="${esc(a.racePace||'')}" placeholder="1:35.200 Ø"></div><div class="field"><label>Konsistenz 1–10</label><input id="e_consistency" type="number" min="1" max="10" value="${esc(a.consistency||'')}"></div><div class="field"><label>Telemetrie-Link</label><input id="e_telemetry" type="url" value="${esc(a.telemetry||'')}" placeholder="https://…"></div></div><div class="field"><label>Analyse / Action Items für ${esc(ESPORT_PROFILE_TRACK)}</label><textarea id="e_trackNotes" class="analysis-note" placeholder="Bremspunkte, Linien, Reifenfenster, nächste Tests …">${esc(a.notes||'')}</textarea></div><button class="btn gold" onclick="saveEsportDriver('${d.id||''}')">Analyse speichern</button><div class="footer-note">Analysen werden pro Strecke im Fahrerprofil geführt. ${Object.keys(analysis).length} / ${ESPORT_TRACKS.length} Strecken dokumentiert.</div></section></div>`;
}
function setEsportAnalysisTrack(track){ ESPORT_PROFILE_TRACK=track; render(); }
function saveEsportDriver(id){
  const value=key=>document.getElementById(key)?.value||''; let d=id?driverById(id):null;
  if(!d){d={id:uid(),createdAt:Date.now(),licenseStatus:'Nicht ausgestellt',history:[]};DB.drivers.push(d);}
  Object.assign(d,{firstName:value('e_firstName'),lastName:value('e_lastName'),number:value('e_number'),nationality:value('e_nationality'),teamId:value('e_teamId'),platform:value('e_platform'),simId:value('e_simId'),photoUrl:value('e_photoUrl')});
  d.esportProfile={...esportProfile(d),status:value('e_status'),role:value('e_role'),coach:value('e_coach'),availability:value('e_availability'),goal:value('e_goal'),focus:value('e_focus'),strengths:value('e_strengths'),coachNotes:value('e_coachNotes'),nextAction:value('e_nextAction'),trackAnalysis:{...esportProfile(d).trackAnalysis,[ESPORT_PROFILE_TRACK]:{bestLap:value('e_bestLap'),racePace:value('e_racePace'),consistency:value('e_consistency'),telemetry:value('e_telemetry'),notes:value('e_trackNotes'),updatedAt:new Date().toISOString()}}};
  persist.drivers(); go('esport-driverform',d.id);
}
function printDriverProfile(id){ const d=driverById(id); if(!d) return; const p=esportProfile(d); printDoc(`<div class="doc"><div class="doc-head"><div><div class="t1">CFC <span>ESPORT</span></div><div class="t2">Professional Driver Profile</div></div><div class="stw">${esc(d.number||'—')}</div></div><h3>${esc(driverName(d))}</h3><p>${esc(teamById(d.teamId)?.name||'Ohne Team')} · ${esc(p.role||'Esport-Fahrer')} · Coach: ${esc(p.coach||'—')}</p><h3>Entwicklung</h3><p>${nl2br(p.goal||'—')}</p><p>${nl2br(p.focus||'—')}</p><h3>Coaching</h3><p>${nl2br(p.coachNotes||'—')}</p><h3>Streckenanalyse</h3><table>${ESPORT_TRACKS.map(track=>{const a=p.trackAnalysis?.[track]||{};return `<tr><td class="k">${esc(track)}</td><td>${esc(a.bestLap||'—')} · ${esc(a.racePace||'—')} · ${esc(a.notes||'Keine Analyse')}</td></tr>`}).join('')}</table></div>`); }
function pageEsportSetup(){
  const track=ESPORT_TRACKS.includes(ROUTE.id)?ROUTE.id:ESPORT_TRACKS[0]; const saved=DB.esportSetups.find(item=>item.track===track); const values=saved?.values||{}; let previous='';
  const rows=SETUP_FIELDS.map(([category,label],index)=>{const categoryRow=category!==previous?`<tr><td colspan="2" class="setup-category">${category}</td></tr>`:'';previous=category;const key='s'+index;return categoryRow+`<tr><td>${label}</td><td><input id="${key}" type="text" value="${esc(values[key]||'')}" placeholder="Wert / Empfehlung"></td></tr>`;}).join('');
  return `<div class="pagehead"><div><div class="eyebrow">CFC Esport · Engineering Room</div><h1>F1 26 Setup Lab</h1></div><div class="actions"><button class="btn" onclick="go('esport')">← Management</button><button class="btn gold" onclick="go('esport-drivers')">Fahrerprofile</button></div></div><div class="panel"><div class="setup-toolbar"><div class="field"><label>Strecke</label><select onchange="go('esport-setup',this.value)">${ESPORT_TRACKS.map(item=>`<option value="${esc(item)}" ${item===track?'selected':''}>${esc(item)}</option>`).join('')}</select></div><div class="field"><label>Setup-Name</label><input id="setup_name" type="text" value="${esc(saved?.name||'Race Setup')}" placeholder="z. B. Qualifying trocken"></div><button class="btn primary" onclick="saveEsportSetup('${track}')">Setup speichern</button><button class="btn danger" onclick="deleteEsportSetup('${track}')">Setup löschen</button></div><div class="track-chips">${ESPORT_TRACKS.map(item=>`<button class="${item===track?'active':''}" onclick="go('esport-setup','${item}')">${esc(item)}</button>`).join('')}</div></div><div class="panel"><h2>F1 26 <b>Setup-Einstellungen</b></h2><p style="color:var(--grey);font-size:13px;margin-top:-4px;">Alle üblichen On-Track-Setupparameter sind pro Strecke und Setup-Version dokumentierbar. Verwende Zahlen, Bereiche oder kurze Notizen.</p><div class="setup-table-wrap"><table class="setup-table"><thead><tr><th>Parameter</th><th>Wert / Empfehlung</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
function saveEsportSetup(track){ const values={}; SETUP_FIELDS.forEach((field,index)=>values['s'+index]=document.getElementById('s'+index)?.value||''); const current=DB.esportSetups.find(item=>item.track===track); const setup={id:current?.id||uid(),track,name:document.getElementById('setup_name')?.value||'Race Setup',values,updatedAt:new Date().toISOString()}; if(current) Object.assign(current,setup); else DB.esportSetups.push(setup); persist.esportSetups(); alert(`Setup für ${track} gespeichert.`); render(); }
function deleteEsportSetup(track){ const setup=DB.esportSetups.find(item=>item.track===track); if(!setup) return; if(!confirm(`Setup für ${track} löschen?`)) return; DB.esportSetups=DB.esportSetups.filter(item=>item.track!==track); persist.esportSetups(); render(); }

/* ============================= ROUTER / APP ============================= */
const App = {};
let ROUTE = {page:'dashboard', id:null};
let CASE_OPENING_SEEN = null;
let CASE_OPENING_MODE = 'none';

function normalizeRoute(page,id){
  if(page==='driver-classification') return {page:'dashboard',id:null};
  return {page:page||'dashboard',id:id||null};
}

const PAGE_TIERS={
  dashboard:1,
  'tier-office':2,
  'tier-office-t2':2,
  'tier-office-t3':3,
  caseform:1,
  cases:1,
  drivers:1,
  drivercases:2,
  market:2,
  escalations:2,
  'escalations-t2':2,
  'escalations-t3':3,
  teams:1,
  transfers:2,
  finance:3,
  'finance-pay':3,
  processes:1,
  'process-catalog':1,
  'process-detail':1,
  'process-form':1,
  'case-processes':1,
  'process-reviews':3,
  'process-management':3,
  'document-templates':3,
  'quick-documents':1,
  'case-review-center':3,
  'vehicle-damage-claims':3,
  'team-portals':2,
  'team-portal':2,
  'database-kb':1,
  warningform:1,
  rulebook:2,
  manage:3,
  hr:3,
  archive:2,
  esport:3,
  'esport-drivers':3,
  'esport-driverform':3,
  'esport-setup':3,
  'esport-presentation':3,
};
function canAccessPage(page){
  const tier=Number(AUTH.profile?.access_tier||0);
  if(tier>=3) return true;
  const requiredTier=PAGE_TIERS[page]??1;
  return tier>=requiredTier;
}
function toggleNavigation(){
  if(typeof document.getElementById!=='function') return;
  const shell=document.getElementById('shell'), toggle=document.getElementById('navToggle'), scrim=document.getElementById('navScrim');
  if(!shell||!toggle||!scrim) return;
  const open=!shell.classList.contains('navigation-open');
  shell.classList.toggle('navigation-open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Menü schließen':'Menü öffnen');
  scrim.hidden=!open;
}
function closeNavigation(){
  if(typeof document.getElementById!=='function') return;
  const shell=document.getElementById('shell'), toggle=document.getElementById('navToggle'), scrim=document.getElementById('navScrim');
  if(!shell||!toggle||!scrim) return;
  shell.classList.remove('navigation-open');
  toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-label','Menü öffnen');
  scrim.hidden=true;
}
function go(page, id){
  const normalized=normalizeRoute(page,id);
  page=normalized.page;
  id=normalized.id;
  if(page==='tier-office') page=currentTier()===3?'tier-office-t3':'tier-office-t2';
  const documentCase=page==='document-create'
    ?DB.cases.find(item=>item.id===id)
    :page==='document-editor'
      ?DB.cases.find(item=>item.id===DB.caseDocuments.find(doc=>doc.id===id)?.caseId)
      :null;
  if(!canAccessPage(page)){
    showAccessNotice(page.startsWith('tier-office-')?`Dieser Arbeitsplatz ist ausschließlich für Tier ${PAGE_TIERS[page]} freigegeben.`:`Dieser Bereich ist erst ab Tier ${PAGE_TIERS[page]||1} freigegeben. Bitte nutze den für deine Stufe vorgesehenen Übergabeweg.`);
    return;
  }
  if(page==='process-form'&&!canStartProcess(id)){
    showAccessNotice(`Der Prozess ${id||''} ist für Tier ${currentTier()} nicht zur Eröffnung freigegeben. Du kannst den Ablauf ansehen und die zuständige Prüfstufe übergeben.`);
    return;
  }
  CASE_OPENING_MODE=page==='caseform'?(id?'existing':'new'):'none';
  ROUTE={page,id:id||null};
  location.hash='#'+page+(id?'/'+id:'');
  closeNavigation();
  render();
  if(page==='caseform'&&id&&currentTier()>=2) loadCaseFinancialAssessment(id);
  window.scrollTo(0,0);
}
async function loadCaseFinancialAssessment(caseId){
  if(!SUPABASE.client||currentTier()<2||CASE_FINANCIAL.loaded.has(caseId)||CASE_FINANCIAL.loading.has(caseId)) return;
  const requesterId=AUTH.profile?.id||AUTH.session?.user?.id;
  CASE_FINANCIAL.loading.add(caseId);
  CASE_FINANCIAL.errors.delete(caseId);
  render();
  try{
    const result=await SUPABASE.client.from('zfc_case_financial_assessments')
      .select('case_id,estimated_amount,currency,assessment_notes,updated_by_name,updated_by_tier,updated_at')
      .eq('case_id',caseId).maybeSingle();
    if(result.error) throw result.error;
    if(requesterId&&(AUTH.profile?.id||AUTH.session?.user?.id)===requesterId){
      if(result.data) CASE_FINANCIAL.records.set(caseId,result.data);
      else CASE_FINANCIAL.records.delete(caseId);
      CASE_FINANCIAL.loaded.add(caseId);
    }
  }catch(error){
    if(requesterId&&(AUTH.profile?.id||AUTH.session?.user?.id)===requesterId){
      CASE_FINANCIAL.errors.set(caseId,`Finanzielle Einschätzung konnte nicht geladen werden: ${error.message||error}`);
      console.error(`Case financial assessment load failed for ${caseId}`,error);
    }
  }finally{
    CASE_FINANCIAL.loading.delete(caseId);
    if(ROUTE.page==='caseform'&&ROUTE.id===caseId) render();
  }
}
async function saveCaseFinancialAssessment(caseId){
  if(currentTier()<2) return showAccessNotice('Finanzielle Einschätzungen dürfen nur von Tier 2 und Tier 3 gespeichert werden.');
  if(!SUPABASE.client) return showAccessNotice('Zum Speichern ist eine sichere Supabase-Verbindung erforderlich.');
  const rawAmount=document.getElementById('case_financial_amount')?.value??'';
  const amount=Number(rawAmount);
  const currency=document.getElementById('case_financial_currency')?.value||'EUR';
  const notes=document.getElementById('case_financial_notes')?.value.trim()||'';
  if(rawAmount===''||!Number.isFinite(amount)||amount<0||!notes){
    return showAccessNotice('Bitte einen gültigen Betrag (ab 0) und eine kurze Begründung eintragen.');
  }
  const result=await SUPABASE.client.from('zfc_case_financial_assessments').upsert({
    case_id:caseId,estimated_amount:amount,currency,assessment_notes:notes
  },{onConflict:'case_id'}).select('case_id,estimated_amount,currency,assessment_notes,updated_by_name,updated_by_tier,updated_at').single();
  if(result.error){
    CASE_FINANCIAL.errors.set(caseId,`Finanzielle Einschätzung konnte nicht gespeichert werden: ${result.error.message}`);
    console.error(`Case financial assessment save failed for ${caseId}`,result.error);
    render();
    return;
  }
  CASE_FINANCIAL.records.set(caseId,result.data);
  CASE_FINANCIAL.loaded.add(caseId);
  CASE_FINANCIAL.errors.delete(caseId);
  showAccessNotice('Finanzielle Einschätzung wurde sicher gespeichert.');
  render();
}
function openIntegrations(){ MANAGE_TAB='integrations'; go('manage'); }
function portalAccessCard(){
  const canCreateProcess=Number(AUTH.profile?.access_tier||0)>=2;
  return `<section class="portal-launch-card">
    <div><span class="eyebrow">ZFC · CFC · Steward Office</span><h2>Wissen &amp; Vorgänge</h2><p>${canCreateProcess?'Erfasse Vorgänge über das passende Prozessformular. Anfragen aus Tier 2 werden Tier 3 zur Prüfung vorgelegt.':'Sieh dir Arbeitsanleitungen und Abläufe an. Prozessvorgänge können ab Tier 2 angelegt werden.'}</p></div>
    <div class="portal-launch-actions"><button class="btn primary" onclick="go('process-catalog')">${canCreateProcess?'Vorgang anlegen':'Prozesskatalog ansehen'}</button><button class="btn gold" onclick="go('processes')">Wissensportal öffnen</button></div>
  </section>`;
}
function pageTierOffice(tier){
  const tierEscalations=DB.escalations.filter(item=>Number(item.targetTier||3)===tier);
  const openEscalations=tierEscalations.filter(item=>!['Zurück an Tier 1','Abgeschlossen'].includes(item.status));
  const escalationPage=tier===2?'escalations-t2':'escalations-t3';
  const workflowCases=DB.cases.filter(c=>{
    const workflow=c.processWorkflow||{};
    const open=!['Freigegeben','Abgelehnt'].includes(workflow.approvalStatus);
    return open&&(Number(workflow.ownerTier)===tier||(tier===2&&Number(workflow.createdByTier)===2&&workflow.createdById===AUTH.profile?.id));
  });
  const requestedLinks=DB.cases.flatMap(c=>(c.processLinkRequests||[])
    .filter(request=>request.status==='Tier-3-Prüfung ausstehend')
    .map(request=>({caseRecord:c,request})));
  const ownLinkRequests=DB.cases.flatMap(c=>(c.processLinkRequests||[])
    .filter(request=>request.status==='Tier-3-Prüfung ausstehend'&&request.requestedById===AUTH.profile?.id)
    .map(request=>({caseRecord:c,request})));
  const tasks=tier===3
    ?[
      ...workflowCases.map(c=>`<button class="tier-office-task" onclick="go('caseform','${esc(c.id)}')"><strong>${esc(c.stw||'Akte')} · ${esc(c.processCode||'Vorgang')}</strong><span>${esc(c.processTitle||c.event||'Tier-3-Prüfung erforderlich')} →</span></button>`),
      ...requestedLinks.map(({caseRecord,request})=>`<button class="tier-office-task" onclick="go('case-processes','${esc(caseRecord.id)}')"><strong>${esc(request.processCode)} · ${esc(caseRecord.stw||'Akte')}</strong><span>${esc(request.reason||'Vorgang prüfen')} →</span></button>`)
    ].join('')
    :[
      ...workflowCases.map(c=>`<button class="tier-office-task" onclick="go('caseform','${esc(c.id)}')"><strong>${esc(c.stw||'Akte')} · ${esc(c.processCode||'Vorgang')}</strong><span>${esc(c.processTitle||c.event||'Prüfung erforderlich')} →</span></button>`),
      ...ownLinkRequests.map(({caseRecord,request})=>`<button class="tier-office-task" onclick="go('case-processes','${esc(caseRecord.id)}')"><strong>${esc(request.processCode)} · ${esc(caseRecord.stw||'Akte')}</strong><span>Tier-3-Prüfung ausstehend · ${esc(request.reason||'')} →</span></button>`)
    ].join('');
  const taskCount=tier===3?requestedLinks.length:workflowCases.length+ownLinkRequests.length;
  return `<div class="tier-office-page">
    <div class="pagehead"><div><div class="eyebrow">Interner Arbeitsbereich · Tier ${tier}</div><h1>Tier ${tier} <b>Arbeitsplatz</b></h1></div><span class="tier-office-badge">ZUGANG: TIER ${tier}</span></div>
    <div class="grid cols-3 tier-office-stats">
      <div class="stat red"><div class="n">${openEscalations.length}</div><div class="l">Offene Eskalierungen</div></div>
      <div class="stat"><div class="n">${workflowCases.length+ (tier===3?requestedLinks.length:0)}</div><div class="l">Zugewiesene Vorgänge</div></div>
      <div class="stat green"><div class="n">${esc(AUTH.profile?.position||'—')}</div><div class="l">Deine Position</div></div>
    </div>
    ${portalAccessCard()}
    <div class="grid cols-2 tier-office-panels">
      <section class="panel tier-office-card">
        <div class="eyebrow">Arbeitskorb · Tier ${tier}</div><h2>Fälle &amp; Aufgaben</h2>
        <p>${tier===3?'Offene Tier-3-Prüfungen und Vorgangsanfragen.':'Deine zugewiesenen Prozessvorgänge und offenen Aufgaben.'}</p>
        <div class="tier-office-tasklist">${tasks||'<div class="workspace-placeholder"><strong>Keine offenen Aufgaben</strong><span>Neue Zuweisungen und Prüfanfragen erscheinen hier automatisch.</span></div>'}</div>
        <button class="btn primary" type="button" onclick="go('${tier===3?'process-reviews':'cases'}')">${tier===3?'Alle Prüfungen öffnen':'Aktenübersicht öffnen'}</button>
      </section>
      <section class="panel tier-office-card">
        <div class="eyebrow">${tier===3?'Leitung & Freigaben':'Anlage & Übergabe'}</div><h2>${tier===3?'Tier-3-Verwaltung':'Mit Tier 3 abstimmen'}</h2>
        <p>${tier===3?'Prüfungen freigeben, Verwaltung steuern und den Arbeitsstand der Liga überblicken.':'Vorgänge erfassen, Akten vervollständigen und Prüfungen nachvollziehbar an Tier 3 übergeben.'}</p>
        <div class="workspace-placeholder"><strong>${tier===3?'Tier 3 · unabhängige Prüfung und Freigabe':'Tier 2 · fachliche Bearbeitung und Dokumentation'}</strong><span>${taskCount} offene Aufgabe(n) · ${openEscalations.length} Eskalierung(en)</span></div>
        <div class="actions"><button class="btn" type="button" onclick="go('${tier===3?'manage':'process-catalog'}')">${tier===3?'Verwaltung öffnen':'Vorgang anlegen'}</button><button class="btn gold" type="button" onclick="go('${escalationPage}')">Tier ${tier} Eskalierungen</button></div>
      </section>
      <section class="panel tier-office-card tier-office-chat">
        <div class="eyebrow">Kommunikation</div><h2>Nachrichten</h2>
        <p>Gemeinsamer Live-Chat für die Abstimmung zwischen Tier 2 und Tier 3.</p>
        <div class="tier-chat-status" id="tierChatStatus" role="status" aria-live="polite">${esc(TIER_CHAT.error|| (TIER_CHAT.connected?'Live-Chat aktiv':'Verbindung wird hergestellt …'))}</div>
        <div class="tier-chat-messages" id="tierChatMessages" role="log" aria-live="polite" aria-relevant="additions text"></div>
        <form class="tier-chat-form" onsubmit="event.preventDefault();sendTierChatMessage()">
          <label class="sr-only" for="tierChatInput">Nachricht an Tier 2 und Tier 3</label>
          <textarea id="tierChatInput" maxlength="2000" rows="2" placeholder="Nachricht schreiben …" required></textarea>
          <button class="btn primary" id="tierChatSend" type="submit" ${TIER_CHAT.sending?'disabled':''}>Senden</button>
        </form>
        <p class="tier-chat-error" id="tierChatError" role="alert">${esc(TIER_CHAT.error)}</p>
      </section>
      <section class="panel tier-office-card tier-office-escalations">
        <div class="eyebrow">Bestehender Ablauf</div><h2>Eskalierungen</h2>
        <p>Die vorhandenen Eskalierungen an Tier ${tier} bleiben über die bestehende Übersicht erreichbar.</p>
        <div class="workspace-placeholder"><strong>${openEscalations.length} offene Eskalierungen</strong><span>Details und Rückmeldungen werden in der Eskalierungsübersicht bearbeitet.</span></div>
        <button class="btn primary" type="button" onclick="go('${escalationPage}')">Eskalierungen öffnen</button>
      </section>
    </div>
  </div>`;
}
window.addEventListener('hashchange', ()=>{
  if(!AUTH.profile) return;
  const h = location.hash.replace('#','');
  let [page,id] = h.split('/');
  const normalized=normalizeRoute(page,id);
  page=normalized.page;
  id=normalized.id;
  if(location.hash!=='#'+page+(id?'/'+id:'')) location.hash='#'+page+(id?'/'+id:'');
  if(page==='tier-office') page=Number(AUTH.profile?.access_tier)===3?'tier-office-t3':'tier-office-t2';
  if(page===ROUTE.page&&id===(ROUTE.id||null)) return;
  if(!canAccessPage(page||'dashboard')||(page==='process-form'&&!canStartProcess(id))){
    showAccessNotice(page==='process-form'?`Der Prozess ${id||''} ist für Tier ${currentTier()} nicht zur Eröffnung freigegeben.`:`Dieser Bereich ist für Tier ${currentTier()} nicht freigegeben.`);
    ROUTE={page:'dashboard',id:null}; location.hash='#dashboard'; render(); return;
  }
  CASE_OPENING_MODE='none';
  ROUTE = {page: page||'dashboard', id: id||null};
  render();
});

const NAV = [
  {id:'dashboard', label:'Dashboard', ic:'01'},
  {id:'tier-office-t2', label:'Arbeitsplatz Tier 2', ic:'00'},
  {id:'tier-office-t3', label:'Arbeitsplatz Tier 3', ic:'00'},
  {id:'caseform', label:'Neue Akte', ic:'02'},
  {id:'cases', label:'Alle Akten', ic:'03'},
  {id:'drivers', label:'Fahrer', ic:'04'},
  {id:'drivercases', label:'Fahrer Cases', ic:'05'},
  {id:'market', label:'FAHRERMARKT', ic:'06'},
  {id:'escalations-t2', label:'ESKALIERUNG T2', ic:'07'},
  {id:'escalations', label:'ESKALIERUNGEN', ic:'07a'},
  {id:'escalations-t3', label:'ESKALIERUNG T3', ic:'07b'},
  {id:'process-reviews', label:'Vorgangsprüfungen', ic:'P3'},
  {id:'case-review-center', label:'Application Center', ic:'AC'},
  {id:'vehicle-damage-claims', label:'Schadenmeldungen', ic:'SD'},
  {id:'team-portals', label:'Teamportal', ic:'TP'},
  {id:'teams', label:'Teams', ic:'08'},
  {id:'transfers', label:'Transfers', ic:'09'},
  {id:'finance', label:'Finanzen', ic:'10'},
  {id:'processes', label:'Prozesse', ic:'11'},
  {id:'quick-documents', label:'Sofort-Dokumente', ic:'PDF'},
  {id:'process-management', label:'Prozessmanagement', ic:'PM'},
  {id:'document-templates', label:'Dokumenterstellung', ic:'DT'},
  {id:'database-kb', label:'Database KB', ic:'KB'},
  {id:'rulebook', label:'Regelwerk', ic:'12'},
  {id:'manage', label:'Verwaltung', ic:'13'},
  {id:'hr', label:'HR', ic:'16'},
  {id:'archive', label:'Archiv', ic:'14'},
  {id:'esport', label:'CFC Esport', ic:'15'},
];

function renderNav(){
  const groups=[
    {tier:1,label:'Allgemeiner Bereich'},
    {tier:2,label:'Tier 2+'},
    {tier:3,label:'Tier 3'}
  ];
  document.getElementById('mainnav').innerHTML=groups.map(group=>{
    const items=currentTier()>=group.tier?NAV.filter(item=>canAccessPage(item.id)&&(PAGE_TIERS[item.id]??1)===group.tier):[];
    if(!items.length) return '';
    return `<div class="navgroup"><div class="navgroup-title">${group.label}</div>${items.map(item=>`
      <div class="navitem ${(ROUTE.page===item.id||(item.id==='esport'&&ROUTE.page.startsWith('esport'))||(item.id==='team-portals'&&ROUTE.page==='team-portal'))?'active':''}" onclick="go('${item.id}')">
        <span class="ic">${item.ic}</span><span class="lbl">${item.label}</span>
      </div>`).join('')}</div>`;
  }).join('');
}

function render(){
  if(!AUTH.profile){ showLogin(); return; }
  if(!canAccessPage(ROUTE.page)){ ROUTE={page:'dashboard',id:null}; location.hash='#dashboard'; }
  document.body.dataset.page = ROUTE.page;
  const pageTitle=document.getElementById('appPageTitle'), topbarTier=document.getElementById('topbarTier');
  const navPage=NAV.find(item=>item.id===ROUTE.page);
  if(pageTitle) pageTitle.textContent=navPage?.label||({caseform:ROUTE.id?'Akte bearbeiten':'Neue Akte','process-catalog':'Prozesskatalog','process-detail':'Prozessdetails','process-form':'Vorgang anlegen','case-processes':'Vorgänge der Akte','process-reviews':'Vorgangsprüfungen','document-create':'Dokument anlegen','document-editor':'Dokument bearbeiten','tier-office-t2':'Tier 2 Arbeitsplatz','tier-office-t3':'Tier 3 Arbeitsplatz'}[ROUTE.page]||'Arbeitsbereich');
  if(topbarTier) topbarTier.textContent=AUTH.profile?.access_role==='tier3_manager'?'TIER 3 MANAGER':`TIER ${currentTier()}`;
  if(ROUTE.page!=='caseform'){
    CASE_OPENING_SEEN = null;
    const overlay=document.getElementById('caseOpeningOverlay');
    if(overlay){
      overlay.hidden=true;
      overlay.classList.add('is-hidden');
      overlay.classList.remove('is-loading');
      overlay.classList.remove('is-opening');
      overlay.innerHTML='';
    }
  }
  renderNav();
  const main = document.getElementById('main');
  if(ROUTE.page==='tier-office-t2') main.innerHTML = pageTierOffice(2);
  else if(ROUTE.page==='tier-office-t3') main.innerHTML = pageTierOffice(3);
  else if(ROUTE.page==='dashboard') main.innerHTML = pageDashboard();
  else if(ROUTE.page==='caseform') main.innerHTML = pageCaseForm(ROUTE.id? DB.cases.find(c=>c.id===ROUTE.id): null);
  else if(ROUTE.page==='document-create') main.innerHTML = pageDocumentCreate(ROUTE.id);
  else if(ROUTE.page==='quick-documents') main.innerHTML = pageQuickDocuments();
  else if(ROUTE.page==='document-editor') main.innerHTML = pageDocumentEditor(ROUTE.id);
  else if(ROUTE.page==='warningform') main.innerHTML = pageWarningForm(ROUTE.id);
  else if(ROUTE.page==='cases') main.innerHTML = pageCaseList();
  else if(ROUTE.page==='drivers') main.innerHTML = pageDriverList();
  else if(ROUTE.page==='drivercases') main.innerHTML = pageDriverCasesOverview();
  else if(ROUTE.page==='driverform') main.innerHTML = pageDriverForm(ROUTE.id? driverById(ROUTE.id): null);
  else if(ROUTE.page==='market') main.innerHTML = ROUTE.id ? pageMarketRequestDetail(ROUTE.id) : pageMarketOverview();
  else if(ROUTE.page==='escalations') main.innerHTML = ROUTE.id ? pageEscalationDetail(ROUTE.id) : pageEscalationHub();
  else if(ROUTE.page==='escalations-t2') main.innerHTML = ROUTE.id ? pageEscalationDetail(ROUTE.id) : pageEscalations(2);
  else if(ROUTE.page==='escalations-t3') main.innerHTML = ROUTE.id ? pageEscalationDetail(ROUTE.id) : pageEscalations(3);
  else if(ROUTE.page==='teams') main.innerHTML = pageTeams();
  else if(ROUTE.page==='transfers') main.innerHTML = pageTransfers();
  else if(ROUTE.page==='finance') main.innerHTML = pageFinance();
  else if(ROUTE.page==='finance-pay') main.innerHTML = pageFinancePayment(ROUTE.id);
  else if(ROUTE.page==='process-catalog') main.innerHTML = pageProcessCatalog();
  else if(ROUTE.page==='process-detail') main.innerHTML = pageProcessDetail(ROUTE.id);
  else if(ROUTE.page==='process-form') main.innerHTML = pageProcessForm(ROUTE.id);
  else if(ROUTE.page==='case-processes') main.innerHTML = pageCaseProcessManagement(ROUTE.id);
  else if(ROUTE.page==='process-reviews') main.innerHTML = pageProcessReviews();
  else if(ROUTE.page==='process-management') main.innerHTML = pageProcessManagement();
  else if(ROUTE.page==='document-templates') main.innerHTML = pageDocumentTemplates();
  else if(ROUTE.page==='database-kb') main.innerHTML = pageDatabaseKB();
  else if(ROUTE.page==='case-review-center') main.innerHTML = pageCaseReviewCenter();
  else if(ROUTE.page==='vehicle-damage-claims') main.innerHTML = pageVehicleDamageClaims(ROUTE.id);
  else if(ROUTE.page==='team-portals') main.innerHTML = pageTeamPortals();
  else if(ROUTE.page==='team-portal') main.innerHTML = pageTeamPortal(ROUTE.id);
  else if(ROUTE.page==='processes') main.innerHTML = pageProcessCatalog();
  else if(ROUTE.page==='manage') main.innerHTML = pageManage();
  else if(ROUTE.page==='hr') main.innerHTML = pageHR(ROUTE.id);
  else if(ROUTE.page==='set-password') main.innerHTML = pageSetPassword();
  else if(ROUTE.page==='archive') main.innerHTML = ROUTE.id ? pageArchiveCase(ROUTE.id) : pageArchive();
  else if(ROUTE.page==='rulebook') main.innerHTML = pageRulebook();
  else if(ROUTE.page==='esport') main.innerHTML = ROUTE.id==='presentation' ? pageEsportPresentation() : pageEsport();
  else if(ROUTE.page==='esport-drivers') main.innerHTML = pageEsportDrivers();
  else if(ROUTE.page==='esport-driverform') main.innerHTML = pageEsportDriverForm(ROUTE.id?driverById(ROUTE.id):null);
  else if(ROUTE.page==='esport-setup') main.innerHTML = pageEsportSetup();
  else main.innerHTML = pageDashboard();
  if(ROUTE.page==='document-create'){
    const selector=document.getElementById('documentTypeSelect');
    if(selector) selector.addEventListener('change',()=>showDocumentTypeInfo(ROUTE.id));
  }
  if(ROUTE.page==='quick-documents'){
    document.getElementById('quickDocumentType')?.addEventListener('change',renderQuickDocumentFields);
    document.getElementById('quickDocumentFields')?.addEventListener('input',renderQuickDocumentPreview);
    document.getElementById('quickDocumentStatus')?.addEventListener('change',renderQuickDocumentPreview);
    renderQuickDocumentPreview();
  }
  if(ROUTE.page==='database-kb'||ROUTE.page==='document-templates'){
    const form=document.querySelector(ROUTE.page==='database-kb'?'.database-kb-editor form':'.management-card-grid form');
    form?.querySelectorAll('input,textarea,select').forEach(input=>input.addEventListener('input',()=>invalidateKnowledgePreview(form)));
  }
  if(ROUTE.page==='document-editor'){
    document.querySelectorAll('[data-document-field],#docAddendum').forEach(input=>input.addEventListener('input',()=>scheduleDocumentAutosave(ROUTE.id)));
  }
  if(ROUTE.page==='tier-office-t2'||ROUTE.page==='tier-office-t3') renderTierChatMessages();
  if(ROUTE.page==='caseform'&&CASE_OPENING_MODE!=='none') showCaseOpening(CASE_OPENING_MODE,ROUTE.id);
  if(ROUTE.page==='cases') renderCaseTable();
  if(ROUTE.page==='drivers') renderDriverTable();
  if(ROUTE.page==='market' && !ROUTE.id) renderMarketTable();
  if(ROUTE.page==='manage'){ renderManageBody(); if(MANAGE_TAB==='integrations') renderPublicSharePanel(); }
}

function showCaseOpening(mode,caseId){
  if(ROUTE.page!=='caseform') return;
  const key=mode==='new'?'new':`existing-${caseId}`;
  if(CASE_OPENING_SEEN===key) return;
  CASE_OPENING_SEEN=key;
  const overlay=document.getElementById('caseOpeningOverlay');
  if(!overlay) return;
  const isNew=mode==='new';
  overlay.hidden=false;
  overlay.classList.remove('is-hidden');
  overlay.classList.remove('is-loading');
  overlay.classList.add('is-opening');
  overlay.innerHTML=`<div class="case-opening-stage" role="status" aria-live="polite">
    <div class="case-opening-hud"><span>JARVES · CASE OS</span><span><i></i> SECURE SESSION</span><span>${isNew?'NEW CASE':'CASE FILE'}</span></div>
    <div class="case-opening-shell"><div class="case-opening-visual" aria-hidden="true">
      <div class="case-opening-orbit orbit-a"></div><div class="case-opening-orbit orbit-b"></div><div class="case-opening-orbit orbit-c"></div>
      <div class="case-opening-reactor"><span class="case-opening-core"></span><span class="case-opening-core-ring"></span><span class="case-opening-scan"></span></div>
      <span class="case-opening-particle particle-a"></span><span class="case-opening-particle particle-b"></span><span class="case-opening-particle particle-c"></span>
      <div class="case-opening-data data-a">SYNC <b>LIVE</b></div><div class="case-opening-data data-b">AUTH <b>T3 / T2</b></div>
    </div><div class="case-opening-console">
      <div class="case-opening-kicker">RACING STEWARDS OFFICE <span>· SYSTEM ONLINE</span></div>
      <h2 class="case-opening-title">${isNew?'JARVES INITIALISIERT':'AKTENZUGRIFF WIRD GEPRÜFT'}</h2>
      <p class="case-opening-copy">${isNew?'Neue Fallakte wird vorbereitet.':'Berechtigungen und aktueller Aktenstand werden geladen.'}</p>
      <div class="case-opening-steps"><span class="active">01 <b>AUTH</b></span><span>02 <b>SYNC</b></span><span>03 <b>READY</b></span></div>
      <div class="case-opening-status">${isNew?'Sichere Sitzung wird aufgebaut …':'Zugriff wird verifiziert …'}</div>
      <div class="case-opening-progress"><span></span></div>
    </div></div><div class="case-opening-footer"><span>ENCRYPTED WORKSPACE</span><span>© ZFC STEWARD SYSTEMS</span></div>
  </div>`;
  const stage=overlay.querySelector('.case-opening-steps');
  const status=overlay.querySelector('.case-opening-status');
  const copy=overlay.querySelector('.case-opening-copy');
  const steps=stage?.querySelectorAll('span')||[];
  const updateStage=(index,message,description)=>{
    if(CASE_OPENING_SEEN!==key||overlay.hidden) return;
    steps.forEach((step,stepIndex)=>step.classList.toggle('active',stepIndex<=index));
    if(status) status.textContent=message;
    if(description) copy.textContent=description;
  };
  setTimeout(()=>updateStage(1,'Aktenstand wird synchronisiert …','Änderungen werden mit dem gemeinsamen Arbeitsbereich abgeglichen.'),1650);
  setTimeout(()=>updateStage(2,'Arbeitsbereich bereit','Jarves öffnet die geschützte Aktenansicht.'),3300);
  setTimeout(()=>closeCaseOpening(overlay,key),5000);
}
function closeCaseOpening(overlay,key){ if(CASE_OPENING_SEEN!==key) return; overlay.hidden=true; overlay.classList.add('is-hidden'); overlay.innerHTML=''; }

/* ============================= FINANCE ============================= */
const FINANCE_CATEGORIES = ['Startkapital','Sponsoring','Preisgeld','Teilnahmegebühr','Ticketverkauf','Rennveranstaltung','Streckenmiete','Server & Technik','Lizenzen','Marketing','Teamprämien','Reisekosten','Sonstiges'];
function pageFinance(){
  const settings=DB.financeSettings||{season:'2026',startingCapital:0,currency:'EUR'};
  const selectedTeam=ROUTE.id||document.getElementById('fin_team_filter')?.value||'';
  const selectedTeamData=selectedTeam?teamById(selectedTeam):null;
  const selectedTeamDrivers=selectedTeamData?DB.drivers.filter(driver=>driver.teamId===selectedTeamData.id).sort((a,b)=>driverName(a).localeCompare(driverName(b))):[];
  const selectedTeamTransactions=selectedTeamData?DB.finance.filter(transaction=>transaction.teamId===selectedTeamData.id):[];
  const teamRows=DB.teams.map(team=>{
    const logo=teamLogo(team);
    return `<button class="finance-team-card" style="--team-accent:${esc(team.color||'var(--gold)')}" onclick="openFinanceTeam('${team.id}',this)" aria-label="Finanzseite von ${esc(team.name)} öffnen">
      <span class="team-logo">${logo?`<img src="${logo}" alt="${esc(team.name)} Logo" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';">`:''}<span class="team-logo-fallback" style="${logo?'':'display:grid;'}">${esc(teamInitials(team))}</span></span>
      <span class="finance-team-name">${esc(team.name)}</span>
    </button>`;
  }).join('');
  const visibleTransactions=selectedTeamData?selectedTeamTransactions:DB.finance;
  const rows=[...visibleTransactions].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(t=>`<tr>
    <td>${fmtDate(t.date)}</td><td>${esc(teamById(t.teamId)?.name||'Liga gesamt')}</td><td>${esc(t.race||'—')}</td><td>${esc(t.category)}</td><td>${esc(t.description||'—')}</td>
    <td>${esc(t.counterparty||'—')}</td><td class="pts ${t.type==='income'?'green-text':'crit'}">${t.type==='income'?'+':'−'} ${financeAmount(t.amount)}</td>
    <td><span class="tag ${t.status==='Gebucht'?'decided':t.status==='Geplant'?'open':'archived'}">${esc(t.status)}</span></td>
    <td style="white-space:nowrap"><button class="btn small" onclick="editFinance('${t.id}')">Bearbeiten</button> ${t.type==='expense'?`<button class="btn small gold" onclick="sendFinanceDiscordNotification('${t.id}')">Discord senden</button>`:''} ${t.status==='Geplant'?`<button class="btn small gold" onclick="markFinancePaid('${t.id}')">Jetzt bezahlen</button>`:''} <button class="btn small danger" onclick="deleteFinance('${t.id}')">Löschen</button></td>
  </tr>`).join('');
  const accountLogo=selectedTeamData?teamLogo(selectedTeamData):'';
  const accountDrivers=selectedTeamDrivers.map(driver=>`<div class="finance-driver" onclick="go('driverform','${driver.id}')"><span class="driver-name">${esc(driverName(driver))}</span><span class="driver-number">${driver.number?`#${esc(driver.number)}`:'ohne Startnummer'}</span></div>`).join('');
  const accountPanel=selectedTeamData?`<div class="panel finance-team-account">
    <div class="finance-account-brand">
      <div class="finance-account-logo">${accountLogo?`<img src="${accountLogo}" alt="${esc(selectedTeamData.name)} Logo" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';">`:''}<span class="team-logo-fallback" style="${accountLogo?'':'display:grid;'}">${esc(teamInitials(selectedTeamData))}</span></div>
      <h2>${esc(selectedTeamData.name)}</h2><div class="team-country">${esc(selectedTeamData.country||'Teamakte')}</div>
    </div>
    <div class="finance-account-summary">
      <div class="stat green"><div class="n">${financeAmount(financeBalance(selectedTeamData.id))}</div><div class="l">Kontostand</div></div>
      <div class="stat green"><div class="n">${financeAmount(financeIncome(selectedTeamData.id))}</div><div class="l">Einnahmen</div></div>
      <div class="stat red"><div class="n">${financeAmount(financeExpense(selectedTeamData.id))}</div><div class="l">Ausgaben</div></div>
      <div class="finance-account-section" style="grid-column:1/-1;"><div class="sectiontitle" style="margin-top:0;">Aktuelle <b>Fahrer</b></div>${accountDrivers?`<div class="finance-driver-list">${accountDrivers}</div>`:'<div class="empty">Für dieses Team sind noch keine Fahrer registriert.</div>'}</div>
    </div>
  </div>`:'';
  return `<div class="pagehead"><div><div class="eyebrow">Teamführung · Saison ${esc(settings.season)}</div><h1>Finanzen${selectedTeamData?` · ${esc(selectedTeamData.name)}`:''}</h1></div><div class="actions">${selectedTeamData?'<button class="btn" onclick="go(\'finance\')">Alle Teams</button>':''}<button class="btn gold" onclick="openIntegrations()">Discord-Webhooks</button><button class="btn" onclick="go('manage')">Verwaltung öffnen</button></div></div>
  <div class="grid cols-4" style="margin-bottom:22px"><div class="stat green"><div class="n">${financeAmount(financeBalance(selectedTeam))}</div><div class="l">Kontostand${selectedTeam?' · Team':''}</div></div><div class="stat"><div class="n">${financeAmount(settings.startingCapital)}</div><div class="l">Startkapital je Team</div></div><div class="stat green"><div class="n">${financeAmount(financeIncome(selectedTeam))}</div><div class="l">Einnahmen</div></div><div class="stat red"><div class="n">${financeAmount(financeExpense(selectedTeam))}</div><div class="l">Ausgaben</div></div></div>
  ${accountPanel}
  <div class="panel"><h2>Team<b>konten</b></h2><p style="margin:-4px 0 16px;color:var(--grey);font-size:13px;">Wähle ein Team, um sein Finanzkonto und alle zugehörigen Buchungen zu öffnen.</p><div class="finance-team-gallery">${teamRows||'<div class="empty">Noch keine Teams angelegt.</div>'}</div></div>
  <div class="panel"><h2>Neue <b>Buchung</b></h2><div class="grid cols-4"><div class="field"><label>Team</label><select id="fin_team">${teamOptions('',true)}</select></div><div class="field"><label>Art</label><select id="fin_type"><option value="expense">Ausgabe / Rennkosten</option><option value="income">Einnahme</option></select></div><div class="field"><label>Betrag (${esc(settings.currency)})</label><input id="fin_amount" type="number" min="0" step="0.01" placeholder="0,00"></div><div class="field"><label>Datum</label><input id="fin_date" type="date" value="${today()}"></div></div><div class="grid cols-4"><div class="field"><label>Grand Prix / Rennen</label><input id="fin_race" type="text" placeholder="z. B. GP Monaco"></div><div class="field"><label>Kategorie</label><select id="fin_category">${selectOptions(FINANCE_CATEGORIES,'Rennveranstaltung')}</select></div><div class="field"><label>Beschreibung</label><input id="fin_description" type="text" placeholder="z. B. Streckenmiete und Marshalling"></div><div class="field"><label>Partner / Empfänger</label><input id="fin_counterparty" type="text" placeholder="z. B. Circuit de Monaco"></div></div><div class="grid cols-4"><div class="field"><label>Status</label><select id="fin_status"><option>Gebucht</option><option>Geplant</option><option>Storniert</option></select></div><div class="field" style="display:flex;align-items:flex-end"><button class="btn primary" onclick="saveFinance()">Buchung speichern</button></div></div></div>
  <div class="panel"><h2>Finanz<b>journal</b></h2><div class="searchbar"><select id="fin_team_filter" onchange="go('finance',this.value)"><option value="">Alle Teams</option>${teamOptions(selectedTeam,false)}</select></div><div style="overflow:auto"><table><thead><tr><th>Datum</th><th>Team</th><th>Rennen</th><th>Kategorie</th><th>Beschreibung</th><th>Partner</th><th>Betrag</th><th>Status</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="9"><div class="empty"><b>Noch keine Finanzbuchungen</b>Erfasse Startkapital, Sponsoren, Rennkosten oder Preisgelder.</div></td></tr>'}</tbody></table></div></div>`;
}
function pageFinancePayment(id){
  const t=DB.finance.find(item=>item.id===id);
  if(!t) return '<div class="panel"><h2>Zahlung nicht gefunden</h2><p class="empty">Dieser Finanzposten existiert nicht mehr.</p></div>';
  return `<div class="pagehead"><div><div class="eyebrow">ZFC Racing Finance</div><h1>Zahlung bestätigen</h1></div></div><div class="panel"><h2>Finanz<b>freigabe</b></h2><table><tbody><tr><td>Rennen</td><td>${esc(t.race||'—')}</td></tr><tr><td>Beschreibung</td><td>${esc(t.description||t.category)}</td></tr><tr><td>Empfänger</td><td>${esc(t.counterparty||'—')}</td></tr><tr><td>Betrag</td><td class="pts">${financeAmount(t.amount)}</td></tr><tr><td>Status</td><td>${esc(t.status)}</td></tr></tbody></table><div style="display:flex;gap:10px;margin-top:22px"><button class="btn primary" onclick="markFinancePaid('${t.id}')">Zahlung jetzt buchen</button><button class="btn" onclick="go('finance')">Abbrechen</button></div></div>`;
}
let EDIT_FINANCE_ID=null;
function editFinance(id){ const t=DB.finance.find(x=>x.id===id); if(!t) return; EDIT_FINANCE_ID=id; render(); setTimeout(()=>{ ['team','type','amount','date','race','category','description','counterparty','status'].forEach(k=>{const el=document.getElementById('fin_'+k); if(el) el.value=t[k==='date'?'date':k]??'';}); document.querySelector('#fin_amount')?.focus(); },0); }
async function saveFinance(){
  const value=id=>document.getElementById('fin_'+id).value; const amount=Number(value('amount'));
  if(!amount || amount<0){ alert('Bitte einen gültigen Betrag eintragen.'); return; }
  let t=EDIT_FINANCE_ID?DB.finance.find(x=>x.id===EDIT_FINANCE_ID):null;
  if(!t){ t={id:uid(),createdAt:new Date().toISOString()}; DB.finance.push(t); }
  Object.assign(t,{season:DB.financeSettings.season,teamId:value('team'),race:value('race'),date:value('date'),type:value('type'),category:value('category'),description:value('description'),amount,counterparty:value('counterparty'),status:value('status'),updatedAt:new Date().toISOString()});
  EDIT_FINANCE_ID=null; await persist.finance(); await syncFinanceTransaction(t); if(t.status==='Geplant'&&t.type==='expense') await sendFinanceDiscordNotification(t); render();
}
async function deleteFinance(id){ if(!confirm('Diese Finanzbuchung wirklich löschen?')) return; DB.finance=DB.finance.filter(t=>t.id!==id); await persist.finance(); if(SUPABASE.client) await SUPABASE.client.from('zfc_finance_transactions').delete().eq('id',id); render(); }
async function markFinancePaid(id){ const t=DB.finance.find(item=>item.id===id); if(!t) return; if(t.status==='Gebucht'){ go('finance'); return; } if(!confirm(`Zahlung über ${financeAmount(t.amount)} wirklich buchen?`)) return; t.status='Gebucht'; t.paidAt=new Date().toISOString(); await persist.finance(); await syncFinanceTransaction(t); go('finance'); }

/* ============================= DASHBOARD ============================= */
function pageDashboard(){
  const total = DB.cases.length;
  const open = DB.cases.filter(c=>c.status==='Neu'||c.status==='Offen'||c.status==='In Untersuchung').length;
  const activeLic = DB.drivers.filter(d=>d.licenseStatus==='Aktiv').length;
  const suspRev = DB.drivers.filter(d=>d.licenseStatus==='Ausgesetzt'||d.licenseStatus==='Entzogen').length;

  const catCount = {};
  DB.cases.forEach(c=> catCount[c.category] = (catCount[c.category]||0)+1);
  const catMax = Math.max(1, ...Object.values(catCount));
  const catRows = Object.entries(catCount).sort((a,b)=>b[1]-a[1]).slice(0,8)
    .map(([k,v])=>`<div class="barrow"><div class="lbl">${esc(k)}</div><div class="track"><div class="fill" style="width:${(v/catMax*100)}%"></div></div><div class="val">${v}</div></div>`).join('')
    || `<div class="empty">Noch keine Akten erfasst.</div>`;

  const teamCount = {};
  DB.cases.forEach(c=>{ if(c.teamInvolved) teamCount[c.teamInvolved]=(teamCount[c.teamInvolved]||0)+1; });
  const teamRows = Object.entries(teamCount).sort((a,b)=>b[1]-a[1]).slice(0,11).map(([tid,v])=>{
    const t = teamById(tid); if(!t) return '';
    return `<tr><td><span class="teamchip"><span class="dot" style="background:${t.color}"></span>${esc(t.name)}</span></td><td class="pts">${v}</td></tr>`;
  }).join('') || `<tr><td colspan="2" style="color:var(--grey-2)">Keine Daten</td></tr>`;

  const recent = [...DB.cases].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,6);
  const recentRows = recent.map(c=>{
    const dt = driverById(c.driverInvolved), tt = teamById(c.teamInvolved);
    return `<tr class="rowlink" onclick="go('caseform','${c.id}')">
      <td class="pts">${esc(c.stw)}</td>
      <td>${esc(c.event||'—')}</td>
      <td>${tt? `<span class="teamchip"><span class="dot" style="background:${tt.color}"></span>${esc(tt.name)}</span>`:'—'}</td>
      <td>${esc(driverName(dt))}</td>
      <td>${esc(c.category||'—')}</td>
      <td><span class="tag ${statusTagClass(c.status)}">${esc(c.status)}</span></td>
    </tr>`;
  }).join('') || `<tr><td colspan="6" style="color:var(--grey-2)">Noch keine Akten vorhanden.</td></tr>`;

  const nextCase = [...DB.cases].sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0))[0];
  return `
  <div class="dashboard-home">
    <section class="dashboard-hero">
      <div class="dashboard-hero-content">
        <div class="eyebrow">ZFC Racing · Race Control Platform</div>
        <h1>Stewards<br><span>Office</span></h1>
        <p>Die zentrale Rennleitung für Fallaufnahme, Beweissicherung und nachvollziehbare Entscheidungen in der ZFC Racing Series.</p>
        <div class="dashboard-hero-meta"><div><strong>${total}</strong>Akten im System</div><div><strong>${open}</strong>offene Vorgänge</div><div><strong>${nextCase?.stw||'—'}</strong>zuletzt aktiv</div></div>
      </div>
    </section>

    ${portalAccessCard()}

    <div class="dashboard-section-head"><h2>Race Control <b>Shortcuts</b></h2><span>Arbeitsbereiche</span></div>
    <div class="dashboard-quicklinks">
      <div class="dashboard-quicklink" onclick="go('process-catalog')"><span class="quick-no">01</span><div><strong>${currentTier()>=2?'Vorgang anlegen':'Prozesskatalog ansehen'}</strong><span>${currentTier()>=2?'Prozess auswählen und zur Prüfung einreichen':'Zuständigkeiten und Ablauf einsehen'}</span></div></div>
      <div class="dashboard-quicklink" onclick="go('cases')"><span class="quick-no">02</span><div><strong>Akten prüfen</strong><span>Status und Entscheidungen</span></div></div>
      <div class="dashboard-quicklink" onclick="go('drivers')"><span class="quick-no">03</span><div><strong>Fahrerregister</strong><span>Lizenzen und Profile</span></div></div>
      <div class="dashboard-quicklink" onclick="go('rulebook')"><span class="quick-no">04</span><div><strong>Regelwerk</strong><span>Sportliche Grundlage</span></div></div>
    </div>

  <div class="grid cols-4" style="margin-bottom:22px;">
    <div class="stat"><div class="n">${total}</div><div class="l">Akten gesamt</div></div>
    <div class="stat amber"><div class="n">${open}</div><div class="l">Offen / in Untersuchung</div></div>
    <div class="stat green"><div class="n">${activeLic}</div><div class="l">Aktive Lizenzen</div></div>
    <div class="stat red"><div class="n">${suspRev}</div><div class="l">Ausgesetzt / entzogen</div></div>
  </div>

  <div class="grid cols-2">
    <div class="panel">
      <h2>Vergehen nach <b>Kategorie</b></h2>
      ${catRows}
    </div>
    <div class="panel">
      <h2>Fälle nach <b>Team</b></h2>
      <table><thead><tr><th>Team</th><th>Fälle</th></tr></thead><tbody>${teamRows}</tbody></table>
    </div>
  </div>

  <div class="panel">
    <h2>Zuletzt bearbeitete <b>Akten</b></h2>
    <table><thead><tr><th>STW-Nr.</th><th>Event</th><th>Team</th><th>Fahrer</th><th>Kategorie</th><th>Status</th></tr></thead>
    <tbody>${recentRows}</tbody></table>
  </div>
  <div class="footer-note">ZFC RACING STEWARD-SYSTEM // Sportliche Integrität durch konsistente Entscheidungsfindung.</div>
  `;
}

function jarvesText(value){
  return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
}
function jarvesWords(value){
  return new Set(jarvesText(value).split(/[^a-z0-9äöüß]+/).filter(word=>word.length>3));
}
function jarvesCaseDraft(caseData){
  const value=id=>document.getElementById(id)?.value?.trim()||'';
  const driverId=document.getElementById('f_driverInvolved')?.value||caseData.driverInvolved||'';
  const affectedDriverId=document.getElementById('f_driverAffected')?.value||caseData.driverAffected||'';
  return {
    ...caseData,
    event:value('f_event')||caseData.event||'',
    sessionType:value('f_sessionType')||caseData.sessionType||'',
    category:value('f_category')||caseData.category||'',
    incidentLap:value('f_incidentLap')||caseData.incidentLap||'',
    driverInvolved:driverId,
    driverAffected:affectedDriverId,
    description:value('f_description')||caseData.description||'',
    evidenceLink:value('f_evidenceLink')||caseData.evidenceLink||'',
    investigationNotes:value('f_investigationNotes')||caseData.investigationNotes||'',
    regulationBreach:value('f_regulationBreach')||caseData.regulationBreach||'',
    precedent:value('f_precedent')||caseData.precedent||'',
    decision:value('f_decision')||caseData.decision||'',
    decisionDetail:value('f_decisionDetail')||caseData.decisionDetail||'',
    reportedBy:value('f_reportedBy')||caseData.reportedBy||'',
    hearingHeld:document.getElementById('f_hearingHeld')?.checked??caseData.hearingHeld??false
  };
}
function jarvesMatchingRules(draft){
  const source=jarvesText(`${draft.category} ${draft.description} ${draft.investigationNotes}`);
  const keywordGroups=[
    ['Überholmanöver',['uberholen','überholen','divebomb','angriff','überlappung']],
    ['Verteidigung der Position',['verteidigen','blockieren','abwehren','spurwechsel']],
    ['Verursachen von Kollisionen',['kollision','kontakt','crash','unfall','zusammenstoss','zusammenstoß']],
    ['Auffahrunfälle',['auffahren','hinten','bremsen','heck']],
    ['Verlassen der Strecke und Vorteilserlangung',['abkürzen','strecke verlassen','track limits','vorteil']],
    ['Rückkehr auf die Strecke',['rückkehr','zurück auf die strecke','wieder auf die strecke']],
    ['Bremsen und Brake Checking',['brake check','bremsprüfung','unerwartet bremsen']],
    ['Unsportliches Verhalten auf der Strecke',['unsportlich','provokation','absicht','gegen die fahrtrichtung']],
    ['Rennstart',['start','formation','jump start','frühstart']],
    ['Turn 1 und erste Rennphase',['erste kurve','turn 1','erste runde','erste phase']]
  ];
  const matches=keywordGroups.filter(([,keywords])=>keywords.some(keyword=>source.includes(jarvesText(keyword)))).map(([title])=>RULEBOOK_SECTIONS.find(section=>section.title===title)).filter(Boolean);
  if(!matches.length){
    const categoryMatch=RULEBOOK_SECTIONS.find(section=>source.includes(jarvesText(section.title)));
    if(categoryMatch) matches.push(categoryMatch);
  }
  return matches.slice(0,3);
}
function jarvesRepeatAnalysis(draft){
  if(!draft.driverInvolved) return {cases:[],score:0};
  const currentWords=jarvesWords(`${draft.category} ${draft.description}`);
  const previous=DB.cases.filter(item=>item.id!==draft.id&&item.driverInvolved===draft.driverInvolved&&(item.status==='Entschieden'||item.status==='Archiviert')).map(item=>{
    const oldWords=jarvesWords(`${item.category} ${item.description}`);
    const shared=[...currentWords].filter(word=>oldWords.has(word)).length;
    const sameCategory=jarvesText(item.category)===jarvesText(draft.category)&&Boolean(draft.category);
    return {...item,shared,sameCategory,score:(sameCategory?3:0)+Math.min(shared,4)};
  }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score);
  return {cases:previous,score:previous[0]?.score||0};
}
function jarvesProfessionalTextLegacy(input,draft,style='detailed'){
  const clean=String(input||'').trim().replace(/[•▪●]/g,'\n').replace(/\r/g,'\n');
  if(!clean) return '';
  const rawSegments=clean.split(/[\n;]+|,\s*(?=[^,]{1,34}(?:,|$))/).map(item=>item.trim()).filter(Boolean);
  const segments=rawSegments.length?rawSegments:[clean.replace(/\s+/g,' ')];
  const source=jarvesText(segments.join(' '));
  const context=[
    draft.event&&`Event: ${draft.event}`,
    draft.sessionType&&`Session: ${draft.sessionType}`,
    draft.incidentLap&&`Zeitpunkt: ${draft.incidentLap}`,
    draft.category&&`Kategorie: ${draft.category}`
  ].filter(Boolean);
  const parties=[
    draft.driverInvolved&&driverName(driverById(draft.driverInvolved)),
    draft.driverAffected&&driverName(driverById(draft.driverAffected))
  ].filter(Boolean);
  const turnMatch=clean.match(/(?:kurve|turn|corner|t)\s*#?\s*(\d{1,2})/i)||clean.match(/\bT\s*(\d{1,2})\b/i);
  const place=turnMatch?`Kurve ${turnMatch[1]}`:'';
  const facts=[];
  if(place) facts.push(`Als Ort wird ${place} genannt.`);
  if(/kontakt|kollision|crash|ber[uü]hr|zusammensto[sß]/i.test(source)) facts.push('Die Stichpunkte nennen einen Kontakt beziehungsweise eine Kollision.');
  if(/[üu]berhol|vorbei|position gewonnen/i.test(source)) facts.push('Die Stichpunkte beschreiben einen Überholvorgang oder Positionsgewinn.');
  if(/verteidig|blockier|spurwechsel|abwehr/i.test(source)) facts.push('Die Stichpunkte betreffen eine Verteidigung der Position beziehungsweise einen Spurwechsel.');
  if(/abgedr[aä]ng|von der strecke|strecke gedr[aä]ng|au[sß]erhalb der strecke|off track/i.test(source)) facts.push('Als Folge wird ein Verlassen der Strecke oder ein Abdrängen genannt.');
  if(/position behalten|position gehalten|position nicht abgegeben/i.test(source)) facts.push('Die Kurzangaben besagen, dass die Position behalten wurde.');
  if(/position verloren|position abgegeben|platz verloren/i.test(source)) facts.push('Die Kurzangaben nennen einen Positionsverlust.');
  if(/bremst|bremsman[oö]ver|sp[aä]t gebremst|brake check/i.test(source)) facts.push('Die Angaben beziehen sich auf ein Bremsmanöver.');
  if(/zeitverlust|schaden|fl[uü]gel|reifenschaden|ausfall|dnf/i.test(source)) facts.push('Ein möglicher Zeitverlust, Schaden oder Ausfall wird in den Stichpunkten erwähnt.');
  const genericSegments=segments.filter(segment=>!facts.some(fact=>{
    const words=jarvesWords(fact);
    return [...jarvesWords(segment)].some(word=>words.has(word));
  }));
  const who=parties.length?`Beteiligte laut Akte: ${parties.join(' und ')}.`:'Die Namen der Beteiligten sind in den Falddaten nicht vollständig zugeordnet.';
  const opener=context.length?`Der Vorfall wird für ${context.join(' · ')} erfasst.`:'Der Vorfall ereignete sich in einer noch nicht näher bezeichneten Session.';
  const factText=facts.length?facts.join(' '):'Die Stichpunkte beschreiben den Vorfall, enthalten aber noch keinen eindeutig zuordenbaren Manöver- oder Folgenhinweis.';
  const remaining=genericSegments.length?`Weitere übermittelte Angaben: ${genericSegments.join('; ')}.`:'';
  const evidence=draft.evidenceLink?`Als Beleg ist folgender Verweis hinterlegt: ${draft.evidenceLink}.`:'In den Falddaten ist noch kein Beweislink hinterlegt.';
  const rule=draft.regulationBreach?`Als zu prüfende Regelstelle ist „${draft.regulationBreach}“ eingetragen.`:'Eine konkrete Regelstelle ist noch nicht zugeordnet.';
  const missing=[];
  if(!draft.incidentLap&&!/\brunde\s*\d+|\bminute\s*\d+/i.test(clean)) missing.push('genauer Zeitpunkt / Runde');
  if(!place&&!/kurve|turn|corner/i.test(clean)) missing.push('Ort oder Kurve');
  if(!draft.evidenceLink) missing.push('Replay, Onboard oder Telemetrie');
  if(!/schaden|zeitverlust|position|ausfall|dnf/i.test(source)) missing.push('unmittelbare Auswirkung auf die Beteiligten');
  const details=style==='concise'?'':style==='formal'?`\n\nAKTENNOTIZ\n${evidence} ${rule}`:`\n\nBEWEISLAGE\n${evidence} ${rule}`;
  const missingSection=style==='concise'?'':`\n\nNOCH ZU PRÜFEN\n${missing.length?missing.map(item=>`• ${item}`).join('\n'):'• Angaben und Beweismittel mit der Akte abgleichen.'}`;
  const disclaimer=style==='concise'?'':'\n\nDie Formulierung ordnet ausschließlich die erfassten Stichworte und Falldaten. Sie ergänzt keine nicht belegten Tatsachen und trifft keine Feststellung zu Schuld oder Sanktion.';
  return `SACHVERHALT · ENTWURF\n${opener} ${who}\n\n${factText}${remaining?` ${remaining}`:''}${details}${missingSection}${disclaimer}`;
}
function jarvesProfessionalText(input,draft,options='detailed'){
  if(typeof options==='string') options={style:options,length:options==='concise'?'concise':'comprehensive'};
  const {style='neutral',length='comprehensive',documentType='incident',perspective='chronological'}=options||{};
  const clean=String(input||'').trim().replace(/[•▪●]/g,'\n').replace(/\r/g,'\n');
  if(!clean) return '';
  const entries=clean.split(/[\n;]+|,\s*(?=[^,]{1,48}(?:,|$))/).map(item=>item.trim()).filter(Boolean);
  const source=jarvesText(clean);
  const context=[
    draft.event&&`Event ${draft.event}`,draft.sessionType&&`Session ${draft.sessionType}`,
    draft.incidentLap&&`Zeitpunkt ${draft.incidentLap}`,draft.category&&`Kategorie ${draft.category}`
  ].filter(Boolean);
  const parties=[
    draft.driverInvolved&&driverName(driverById(draft.driverInvolved)),
    draft.driverAffected&&driverName(driverById(draft.driverAffected))
  ].filter(Boolean);
  const turnMatch=clean.match(/(?:kurve|turn|corner|t)\s*#?\s*(\d{1,2})/i)||clean.match(/\bT\s*(\d{1,2})\b/i);
  const place=turnMatch?`Kurve ${turnMatch[1]}`:'';
  const observations=[];
  if(place) observations.push(`Als Ortsangabe wird ${place} genannt.`);
  if(/kontakt|kollision|crash|ber[uü]hr|zusammensto[sß]/i.test(source)) observations.push('Die Kurzmeldung enthält einen Hinweis auf Kontakt oder eine Kollision. Daraus allein lässt sich weder Ursache noch Verantwortlichkeit ableiten.');
  if(/[üu]berhol|vorbei|position gewonnen/i.test(source)) observations.push('Die Angaben deuten auf einen Überholvorgang oder eine Positionsveränderung hin.');
  if(/verteidig|blockier|spurwechsel|abwehr/i.test(source)) observations.push('Die Stichworte betreffen eine Verteidigung der Position oder einen Spurwechsel.');
  if(/abgedr[aä]ng|von der strecke|strecke gedr[aä]ng|au[sß]erhalb der strecke|off track/i.test(source)) observations.push('Als möglicher Streckenverlauf wird ein Abdrängen oder Verlassen der Strecke genannt.');
  if(/position behalten|position gehalten|position nicht abgegeben/i.test(source)) observations.push('Laut Kurzangabe wurde die bisherige Position beibehalten.');
  if(/position verloren|position abgegeben|platz verloren/i.test(source)) observations.push('Laut Kurzangabe ging eine Position verloren oder wurde abgegeben.');
  if(/bremst|bremsman[oö]ver|sp[aä]t gebremst|brake check/i.test(source)) observations.push('Die Stichworte enthalten einen Hinweis auf ein Bremsmanöver.');
  if(/zeitverlust|schaden|fl[uü]gel|reifenschaden|ausfall|dnf/i.test(source)) observations.push('Ein möglicher Schaden, Zeitverlust oder Ausfall wird erwähnt und muss anhand der Quellen bestätigt werden.');
  if(/funk|team radio|radio|meldung/i.test(source)) observations.push('Die Eingabe enthält einen Hinweis auf eine Funk- oder Kommunikationsmeldung.');
  const evidence=draft.evidenceLink
    ?`In der Akte ist der Beweisverweis „${draft.evidenceLink}“ eingetragen. Zu prüfen sind sein Bezug zur Session, der Zeitbereich und die Vollständigkeit des Materials.`
    :'In der Akte ist derzeit kein Beweisverweis hinterlegt. Sofern verfügbar, sollten Replay, Onboard-Aufnahmen und Telemetrie mit Zeitmarken gesichert und gemeinsam abgeglichen werden.';
  const investigation=draft.investigationNotes
    ?`Als Untersuchungsnotiz ist erfasst: „${draft.investigationNotes}“. Sie sollte von der Eingangsmeldung getrennt und einer Quelle oder einem Bearbeitungsschritt zugeordnet werden.`
    :'Eine gesonderte Untersuchungsnotiz ist noch nicht hinterlegt. Beobachtungen der Stewards, Aussagen der Beteiligten und technische Auswertung sollten getrennt dokumentiert werden.';
  const rule=draft.regulationBreach
    ?`Als mögliche Regelgrundlage ist „${draft.regulationBreach}“ eingetragen. Die Zuordnung ist vorläufig und muss anhand des anwendbaren Regelwortlauts geprüft werden.`
    :'Eine konkrete Regelstelle ist noch nicht zugeordnet. Die Regelprüfung sollte nach Feststellung des tatsächlichen Ablaufs erfolgen.';
  const missing=[];
  if(!draft.incidentLap&&!/\brunde\s*\d+|\bminute\s*\d+/i.test(clean)) missing.push('Zeitpunkt, Runde oder Zeitmarke des Vorfalls');
  if(!place&&!/kurve|turn|corner|gerade|boxengasse/i.test(source)) missing.push('genauer Ort und Streckenabschnitt');
  if(!parties.length) missing.push('Namen und Rollen der beteiligten Fahrer');
  if(!draft.evidenceLink) missing.push('Replay-/Onboard-Beleg oder Telemetrie mit Zeitmarke');
  if(!/schaden|zeitverlust|position|ausfall|dnf|folgen/i.test(source)) missing.push('Auswirkungen auf Position, Fahrzeug oder Rennergebnis');
  if(!draft.investigationNotes&&!/zeuge|funk|aussage|bestätig|bestatigt|widerspruch/i.test(source)) missing.push('Aussagen der Beteiligten und mögliche abweichende Darstellungen');
  const intro=perspective==='analysis'
    ?'Diese Arbeitsfassung ordnet die eingegangenen Angaben und stellt die noch erforderlichen Prüfschritte in den Vordergrund.'
    :perspective==='decision'
      ?'Diese Arbeitsfassung unterstützt eine nachvollziehbare Entscheidungsvorbereitung; sie ersetzt weder die Beweiswürdigung noch eine erforderliche Freigabe.'
      :'Diese Arbeitsfassung hält den aktuellen Aktenstand fest und trennt die Eingangsmeldung von noch zu verifizierenden Umständen.';
  const setting=context.length?`Der Vorgang ist dem ${context.join(', ')} zugeordnet.`:'Event, Session, Zeitpunkt und Kategorie sind noch nicht vollständig in der Akte hinterlegt.';
  const participants=parties.length?`Als beteiligte Personen sind ${parties.join(' und ')} erfasst.`:'Die beteiligten Personen sind in den Falddaten noch nicht vollständig zugeordnet.';
  const reportLead=style==='plain'
    ?'Gemeldet wurde:'
    :style==='formal'
      ?'Als Eingangsschilderung wurden folgende Stichworte dokumentiert:'
      :'Die übermittelte Kurzmeldung lautet:';
  const types={
    incident:['SACHVERHALTSBERICHT','Meldung und Aktenkontext'],
    investigation:['UNTERSUCHUNGSVERMERK','Prüfauftrag und Untersuchungsstand'],
    hearing:['GESPRÄCHSVERMERK','Anlass und Gesprächsstand'],
    evidence:['BEWEISMITTELVERMERK','Quellen und Beweissicherung'],
    handover:['ÜBERGABEBERICHT','Übergabekontext und Arbeitsstand']
  };
  const [title,firstHeading]=types[documentType]||types.incident;
  const sections=[
    [firstHeading,`${intro} ${setting} ${participants} Gegenstand ist die sachliche Dokumentation eines gemeldeten Vorgangs.`],
    ['EINGANGSMELDUNG UND BEOBACHTUNGEN',`${reportLead} „${clean.replace(/\s+/g,' ').replace(/[;,\s]+$/,'')}“. ${observations.length?observations.join(' '):'Die Stichworte enthalten noch keinen eindeutigen Hinweis auf Manöver, Zeitpunkt oder Folgen und bleiben deshalb als Ausgangsangabe erhalten.'} Die Angaben sind zunächst als Meldung und nicht ohne Quellenabgleich als festgestellter Ablauf zu behandeln.`]
  ];
  if(documentType==='hearing'){
    sections.push(['ANHÖRUNG UND DARSTELLUNGEN',draft.hearingHeld
      ?'Die Akte markiert eine Anhörung als durchgeführt. Individuelle Aussagen, Rückfragen und Antworten sind in den verfügbaren Feldern jedoch nicht vollständig strukturiert erfasst. Sie sind getrennt nach Person und möglichst nah am Wortlaut zu ergänzen.'
      :'In der Akte ist bislang keine durchgeführte Anhörung markiert. Zu dokumentieren sind Zeitpunkt, anwesende Personen, jeweilige Darstellung sowie Rückfragen und Antworten.']);
  }else if(documentType==='evidence'){
    sections.push(['BEWEISMITTEL UND QUELLEN',`${evidence} Bei Video sind Perspektive, Sichtlücken und der Kontext vor sowie nach dem relevanten Moment festzuhalten. Bei Telemetrie sind Zeitbasis und betroffene Fahrzeuge abzugleichen.`]);
  }else if(documentType==='handover'){
    sections.push(['BISHERIGER BEARBEITUNGSSTAND',investigation]);
    sections.push(['ÜBERGABEAUFTRAG','Die nächste Prüfstufe sollte den Ablauf anhand der Quellen verifizieren, die Sichtweisen der Beteiligten getrennt erfassen und offene Tatsachenfragen beantworten. Fehlende Unterlagen, Rückfragen, Zuständigkeiten und der nächste Arbeitsschritt sind festzuhalten.']);
  }else{
    sections.push(['UNTERSUCHUNG UND QUELLEN',`${investigation} ${evidence}`]);
  }
  if(documentType!=='evidence'&&documentType!=='handover'){
    sections.push(['REGEL- UND VERGLEICHSPRÜFUNG',`${rule}${draft.precedent?` Als Vergleichsfall ist „${draft.precedent}“ notiert. Vor einer Heranziehung sind Regelversion und entscheidende Tatsachen auf Vergleichbarkeit zu prüfen.`:' Ein Vergleichsfall ist nicht angegeben; er darf die Prüfung der konkreten Umstände nicht ersetzen.'}`]);
  }
  if(length==='comprehensive'){
    sections.push(['PRÜFPLAN – TATSACHEN UND BEWEISE',`Zunächst sind die Positionen und Abstände der Fahrzeuge unmittelbar vor dem Ereignis zu rekonstruieren. Danach sollten erkennbare Lenk-, Brems- und Beschleunigungsvorgänge sowie die zeitliche Abfolge mit mehreren Quellen abgeglichen werden. Zu jeder wesentlichen Aussage ist festzuhalten, ob sie durch Replay, Onboard, Telemetrie, Funk oder eine unabhängige Beobachtung gestützt wird. ${missing.length?`Aktuell offen sind insbesondere: ${missing.join('; ')}.`:'Auch bei vollständig wirkenden Angaben ist zu dokumentieren, welche Quellen ausgewertet wurden und ob sie übereinstimmen.'} Widersprüche und nicht sichtbare Details bleiben ausdrücklich offen und werden nicht durch Annahmen ersetzt.`]);
    sections.push(['PRÜFPLAN – SPORTLICHE WÜRDIGUNG',`Erst nach dem Abgleich der Tatsachen sollte geprüft werden, welche Regel in der konkreten Situation gilt. Zu berücksichtigen sind die Handlungsmöglichkeiten und Sichtweisen aller Beteiligten, die Vermeidbarkeit des Vorgangs sowie belegte Folgen für Position, Fahrzeug und weitere Fahrer. Belastende und entlastende Informationen sind gleich sorgfältig einzubeziehen. Die in der Akte genannte Regelstelle ist ein Prüfhinweis, kein bereits festgestellter Verstoß.`]);
    sections.push(['VERFAHREN UND ENTSCHEIDUNGSVORBEREITUNG',`Den Beteiligten sollte der konkrete Prüfgegenstand verständlich mitgeteilt und Gelegenheit zur Stellungnahme gegeben werden. Neue entscheidungserhebliche Belege sollten mit Quelle und Zeitmarke dokumentiert werden. Eine spätere Entscheidung sollte Tatsachenfeststellung, Regelbezug, Begründung und gegebenenfalls Maßnahme nachvollziehbar trennen. ${draft.decisionDetail||draft.decision?`In der Akte ist folgende Entscheidungsangabe vorhanden: „${draft.decisionDetail||draft.decision}“. Vor Übernahme als Ergebnis sind Tatsachengrundlage, Zuständigkeit und erforderliche Freigabe zu prüfen.`:'In den verfügbaren Falldaten ist noch keine abschließende Entscheidung dokumentiert.'}`]);
  }else if(length==='standard'){
    sections.push(['NÄCHSTE SCHRITTE','Beweise sichern, Zeit und Ort verifizieren, Beteiligte anhören, Abweichungen zwischen Quellen dokumentieren und erst danach den Regelbezug sowie eine mögliche Entscheidung begründen.']);
  }
  if(entries.length>1) sections.push(['STICHWORTPROTOKOLL',entries.map(entry=>`• ${entry}`).join('\n')]);
  if(length!=='concise'){
    sections.push(['NOCH ZU ERGÄNZEN',missing.length?missing.map(item=>`• ${item}`).join('\n'):'• Quellen und Falldaten vor Abschluss nochmals auf Vollständigkeit und Übereinstimmung prüfen.']);
    sections.push(['STATUS DES TEXTES',style==='plain'
      ?'Einfach formulierter Arbeitsentwurf. Die Angaben sind noch zu prüfen; der Text ist keine Entscheidung.'
      :'Arbeitsentwurf zur redaktionellen Unterstützung. Er ergänzt keine nicht belegten Tatsachen und trifft keine Feststellung zu Schuld oder Sanktion. Vor Übernahme sind Inhalt, Quellen, Zuständigkeit und Freigabe zu prüfen.']);
  }
  return `${style==='formal'?'AKTENNOTIZ · ':''}${title} · ENTWURF\n\n${sections.map(([heading,text])=>`${heading}\n${text}`).join('\n\n')}`;
}
function jarvesResult(title,content){
  const result=document.getElementById('jarves_result');
  if(!result) return;
  result.innerHTML=`<h4>${esc(title)}</h4>${content}`;
  result.classList.add('is-visible');
}
function jarvesOpen(){
  const launcher=document.getElementById('jarves_launcher'), panel=document.getElementById('jarves_panel'), welcome=document.getElementById('jarves_welcome');
  if(!launcher||!panel) return;
  if(panel.classList.contains('is-booting')) return;
  launcher.classList.add('is-hidden'); panel.classList.remove('is-closed'); panel.classList.add('is-booting');
  let boot=panel.querySelector('.jarves-boot');
  if(!boot){
    boot=document.createElement('div');
    boot.className='jarves-boot';
    boot.setAttribute('role','status');
    boot.setAttribute('aria-live','polite');
    boot.innerHTML='<div class="jarves-boot-reactor" aria-hidden="true"><i></i><b></b><span></span></div><div class="jarves-boot-brand">JARVES <small>CASE INTELLIGENCE</small></div><strong class="jarves-boot-title">Sichere Sitzung wird vorbereitet</strong><span class="jarves-boot-message">Verbindung zur Akte wird geprüft …</span><div class="jarves-boot-steps"><span class="active">AUTH</span><span>CASE SYNC</span><span>READY</span></div><div class="jarves-boot-progress"><i></i></div><button class="btn small jarves-boot-close" onclick="jarvesClose()">Agent schließen</button>';
    panel.appendChild(boot);
  }
  const bootMessage=boot.querySelector('.jarves-boot-message');
  const bootSteps=boot.querySelectorAll('.jarves-boot-steps span');
  const setBootStep=(index,message)=>{
    if(!panel.isConnected||!panel.classList.contains('is-booting')) return;
    if(bootMessage) bootMessage.textContent=message;
    bootSteps.forEach((step,stepIndex)=>step.classList.toggle('active',stepIndex<=index));
  };
  window.clearTimeout(JARVES_BOOT_TIMERS[0]);
  window.clearTimeout(JARVES_BOOT_TIMERS[1]);
  window.clearTimeout(JARVES_BOOT_TIMERS[2]);
  JARVES_BOOT_TIMERS=[
    window.setTimeout(()=>setBootStep(1,'Falldaten und Kontext werden abgeglichen …'),1650),
    window.setTimeout(()=>setBootStep(2,'Jarves ist bereit für deine Stichworte.'),3300),
    window.setTimeout(()=>{
      if(!panel.isConnected) return;
      panel.classList.remove('is-booting');
      boot.remove();
      if(welcome){ welcome.classList.remove('is-playing'); void welcome.offsetWidth; welcome.classList.add('is-playing'); }
      document.getElementById('jarves_prompt')?.focus({preventScroll:true});
    },5000)
  ];
}
function jarvesClose(){
  const panel=document.getElementById('jarves_panel');
  JARVES_BOOT_TIMERS.forEach(timer=>window.clearTimeout(timer));
  JARVES_BOOT_TIMERS=[];
  panel?.classList.remove('is-booting');
  panel?.querySelector('.jarves-boot')?.remove();
  panel?.classList.add('is-closed');
  document.getElementById('jarves_launcher')?.classList.remove('is-hidden');
}
function jarvesTab(tab){
  document.querySelectorAll('.jarves-tab').forEach(button=>button.classList.toggle('active',button.dataset.tab===tab));
  document.querySelectorAll('.jarves-view').forEach(view=>view.classList.toggle('active',view.dataset.view===tab));
}
function jarvesRewrite(){
  const draft=jarvesCaseDraft(DB.cases.find(item=>item.id===ROUTE.id)||{});
  const input=document.getElementById('jarves_prompt')?.value.trim()||draft.description;
  if(!input){ jarvesResult('Jarves wartet auf Text','<p>Bitte zuerst eine kurze Beschreibung eingeben.</p>'); return; }
  const professional=jarvesProfessionalText(input,draft,{
    style:document.getElementById('jarves_style')?.value||'neutral',
    length:document.getElementById('jarves_length')?.value||'comprehensive',
    documentType:document.getElementById('jarves_document_type')?.value||'incident',
    perspective:document.getElementById('jarves_perspective')?.value||'chronological'
  });
  const output=document.getElementById('jarves_output');
  if(output) output.value=professional;
  jarvesResult('Entwurf aus Stichworten erstellt','<p>Falldaten aus der Akte wurden übernommen. Jarves ergänzt keine unbekannten Tatsachen. Prüfe den Entwurf und übernimm ihn bei Bedarf direkt in die Akte.</p>');
}
function jarvesUseDraft(){
  const output=document.getElementById('jarves_output'), description=document.getElementById('f_description');
  if(!output?.value||!description){ jarvesResult('Kein Entwurf zum Übernehmen','<p>Erstelle zuerst einen Textentwurf.</p>'); return; }
  description.value=output.value;
  description.dispatchEvent(new Event('input',{bubbles:true}));
  jarvesResult('Entwurf übernommen','<p>Der Text wurde in die Aktenbeschreibung eingesetzt. Bitte prüfe ihn vor dem Speichern.</p>');
  description.scrollIntoView({behavior:'smooth',block:'center'});
}
function jarvesAddHint(keyword){
  const input=document.getElementById('jarves_prompt');
  if(!input) return;
  const existing=input.value.trim();
  input.value=existing?`${existing}${existing.endsWith(',')?'':', '}${keyword}`:keyword;
  input.focus();
}
async function jarvesCopyText(){
  const output=document.getElementById('jarves_output');
  if(!output?.value){ jarvesResult('Noch kein Text vorhanden','<p>Erstelle zuerst einen Sachverhalt.</p>'); return; }
  try{ await navigator.clipboard.writeText(output.value); }
  catch(error){ output.select(); document.execCommand('copy'); }
  jarvesResult('Sachverhalt kopiert','<p>Der Text liegt jetzt in der Zwischenablage. Füge ihn manuell in „Beschreibung des Vorfalls“ ein.</p>');
}
function jarvesAnalyzeCurrent(){
  const draft=jarvesCaseDraft(DB.cases.find(item=>item.id===ROUTE.id)||{});
  const rules=jarvesMatchingRules(draft), repeat=jarvesRepeatAnalysis(draft);
  const ruleHtml=rules.length?`<p><b>Voraussichtlich relevante Regelstellen:</b></p><ul>${rules.map(rule=>`<li><b>${esc(rule.title)}</b> — ${esc(rule.text)}</li>`).join('')}</ul>`:'<p>Keine eindeutige Regelstelle erkannt. Bitte Sachverhalt und Beweismittel präzisieren.</p>';
  const repeatHtml=repeat.cases.length?`<p><b>Hinweis auf möglichen Wiederholungsfall:</b> ${repeat.cases.length} frühere Akte mit vergleichbaren Merkmalen.</p><ul>${repeat.cases.slice(0,3).map(item=>`<li>${esc(item.stw||'Akte')} · ${esc(item.category||'ohne Kategorie')} · ${esc(item.status||'ohne Status')}</li>`).join('')}</ul>`:'<p><b>Kein Wiederholungsfall erkannt.</b> Es wurde keine passende entschiedene oder archivierte Akte für diesen Fahrer gefunden.</p>';
  jarvesResult('Fallanalyse',`${ruleHtml}<p class="jarves-note">Jarves liefert eine redaktionelle Vorprüfung. Die endgültige Bewertung bleibt bei den Stewards.</p>`);
  const hints=document.getElementById('jarves_analysis_hints');
  if(hints){ hints.innerHTML=`<h4>Weitere Analysepunkte</h4>${repeatHtml}<p>Prüfe zusätzlich Fahrzeugpositionen, Abstand, Reaktion, mögliche Vermeidbarkeit und die unmittelbare Auswirkung auf das Renngeschehen.</p>`; hints.classList.add('is-visible'); }
}
function jarvesApplyRules(){
  const draft=jarvesCaseDraft(DB.cases.find(item=>item.id===ROUTE.id)||{}), rules=jarvesMatchingRules(draft), field=document.getElementById('f_regulationBreach');
  if(!rules.length){ jarvesResult('Regelwerk','<p>Keine eindeutige Regelstelle erkannt. Beschreibe Manöver, Kontakt, Strecke und Folge möglichst konkret.</p>'); return; }
  const value=rules.map(rule=>rule.title).join(' · ');
  if(field) field.value=value;
  jarvesResult('Regelwerk zugeordnet',`<p>${rules.map(rule=>`<b>${esc(rule.title)}</b>: ${esc(rule.text)}`).join('</p><p>')}</p><p class="jarves-note">Die Zuordnung wurde in das Feld „Klarer Regelverstoß“ übernommen.</p>`);
}
function jarvesAnalyzeAll(){
  const draft=jarvesCaseDraft(DB.cases.find(item=>item.id===ROUTE.id)||{}), driverId=draft.driverInvolved;
  if(!driverId){ jarvesResult('Alle Fälle analysieren','<p>Bitte zuerst einen betroffenen Fahrer auswählen.</p>'); return; }
  const related=casesForDriver(driverId).filter(item=>item.driverInvolved===driverId), decided=related.filter(item=>item.status==='Entschieden'||item.status==='Archiviert'), points=decided.reduce((sum,item)=>sum+(parseInt(item.penaltyPoints)||0),0);
  jarvesResult('Fahrerakte analysiert',`<p><b>${esc(driverName(driverById(driverId)))}</b> erscheint in ${related.length} Akte(n), davon ${decided.length} entschieden oder archiviert.</p><p>Gesammelte Strafpunkte aus entschiedenen Akten: <b>${points}</b>.</p>${decided.length?`<ul>${decided.slice(0,6).map(item=>`<li>${esc(item.stw||'Akte')} · ${esc(item.category||'ohne Kategorie')} · ${esc(item.decision||'ohne Entscheidung')}</li>`).join('')}</ul>`:'<p>Noch keine abgeschlossenen Fälle zur Wiederholungsprüfung vorhanden.</p>'}<p class="jarves-note">Diese Übersicht unterstützt die Prüfung und ersetzt keine Steward-Entscheidung.</p>`);
}
function jarvesCasePanel(caseData){
  return `<div id="jarves_launcher" class="jarves-launcher"><button class="jarves-launch-button" aria-label="Jarves öffnen" onclick="jarvesOpen()"><span>J</span></button><div class="jarves-launch-copy"><span class="jarves-launch-kicker">STEWARD INTELLIGENCE</span><strong>Jarves Case Agent</strong><span>Stichworte rein. Klarer Aktenentwurf raus.</span></div><button class="btn primary jarves-launch-cta" onclick="jarvesOpen()">Agent starten <span>→</span></button></div>
  <section id="jarves_panel" class="jarves-panel is-closed"><div class="jarves-head"><div class="jarves-identity"><div class="jarves-avatar"><i>J</i><b></b></div><div><strong>Jarves <span class="jarves-online-dot"></span></strong><small>CASE INTELLIGENCE · STEWARD SUPPORT</small></div></div><div class="jarves-head-actions"><span class="jarves-status">SYSTEM BEREIT</span><button class="btn small" onclick="jarvesClose()">Schließen ×</button></div></div>
  <div class="jarves-agent-banner"><div><span class="jarves-banner-label">DEIN RACE CONTROL COPILOT</span><h2>Aus Stichworten wird ein <b>klarer Sachverhalt.</b></h2><p>Jarves ordnet deine Angaben und nutzt die Aktenfelder als Kontext. Keine erfundenen Fakten, keine automatische Entscheidung.</p></div><div class="jarves-banner-orb" aria-hidden="true"><i></i><b></b><span></span></div></div>
  <div class="jarves-body"><div id="jarves_welcome" class="jarves-welcome">JARVES ONLINE <span>· Dein Arbeitsbereich ist bereit</span></div><div class="jarves-tabs"><button class="jarves-tab active" data-tab="writer" onclick="jarvesTab('writer')"><span>01</span> Textwerkstatt</button><button class="jarves-tab" data-tab="analysis" onclick="jarvesTab('analysis')"><span>02</span> Fallanalyse</button></div>
  <div class="jarves-view active" data-view="writer"><div class="jarves-writer-layout"><div class="jarves-writer-input"><div class="jarves-section-heading"><div><span class="jarves-section-no">EINGABE · FREI FORMULIERT</span><h3>Was ist passiert?</h3></div><span class="jarves-input-hint">Stichworte genügen</span></div><p>Ein paar Worte reichen. Event, Session, Runde und Beteiligte ergänzt Jarves aus der Akte.</p><textarea id="jarves_prompt" rows="4" placeholder="z. B. T4 · Kontakt · Gegner neben Strecke · Position behalten"></textarea><div class="jarves-keyword-label">SCHNELLE STICHWORTE <span>zum Ergänzen anklicken</span></div><div class="jarves-keyword-chips"><button type="button" onclick="jarvesAddHint('Kontakt')">+ Kontakt</button><button type="button" onclick="jarvesAddHint('Kurve ')">+ Kurve</button><button type="button" onclick="jarvesAddHint('von der Strecke')">+ Streckenfolge</button><button type="button" onclick="jarvesAddHint('Position behalten')">+ Position</button><button type="button" onclick="jarvesAddHint('Replay vorhanden')">+ Beleg</button></div><div class="grid cols-2 jarves-options"><div class="field jarves-style-field"><label for="jarves_document_type">Dokumenttyp</label><select id="jarves_document_type"><option value="incident">Sachverhaltsbericht</option><option value="investigation">Untersuchungsvermerk</option><option value="hearing">Gesprächsvermerk</option><option value="evidence">Beweismittelvermerk</option><option value="handover">Übergabebericht</option></select></div><div class="field jarves-style-field"><label for="jarves_length">Umfang</label><select id="jarves_length"><option value="comprehensive">Ausführlich · mit Prüfplan</option><option value="standard">Standard · nächste Schritte</option><option value="concise">Kurzprotokoll</option></select></div><div class="field jarves-style-field"><label for="jarves_style">Sprachstil</label><select id="jarves_style"><option value="neutral">Neutral und sachlich</option><option value="formal">Formelle Aktennotiz</option><option value="plain">Einfach verständlich</option></select></div><div class="field jarves-style-field"><label for="jarves_perspective">Schwerpunkt</label><select id="jarves_perspective"><option value="chronological">Chronologischer Aktenstand</option><option value="analysis">Prüfung und offene Fragen</option><option value="decision">Entscheidungsvorbereitung</option></select></div></div><button class="btn primary jarves-generate" onclick="jarvesRewrite()"><span>✦</span> Entwurf erstellen</button><small class="jarves-privacy">Lokal im Browser verarbeitet · keine externe KI-Übertragung. Längere Entwürfe basieren auf Vorlagen und Aktenfeldern.</small></div>
  <div class="jarves-writer-output"><div class="jarves-section-heading"><div><span class="jarves-section-no">ERGEBNIS · ZUM PRÜFEN</span><h3>Dein Aktenentwurf</h3></div><span class="jarves-draft-badge">ENTWURF</span></div><textarea id="jarves_output" class="jarves-output" readonly placeholder="Dein strukturierter Entwurf erscheint hier — inklusive fehlender Angaben zur Nachprüfung."></textarea><div class="jarves-copy-row"><span class="jarves-note">Vor Übernahme bitte sachlich prüfen.</span><div><button class="btn gold" onclick="jarvesCopyText()">Kopieren</button> <button class="btn primary" onclick="jarvesUseDraft()">In Akte übernehmen</button></div></div></div></div><div id="jarves_result" class="jarves-result" aria-live="polite"></div></div>
  <div class="jarves-view" data-view="analysis"><p>Jarves vergleicht den aktuellen Aktenstand mit dem Regelwerk und bereits entschiedenen Fällen. Hinweise sind keine Entscheidung.</p><div class="jarves-actions"><button class="btn" onclick="jarvesApplyRules()">✦ Regelwerk zuordnen</button><button class="btn" onclick="jarvesAnalyzeCurrent()">Diesen Fall analysieren</button><button class="btn" onclick="jarvesAnalyzeAll()">Fahrerhistorie prüfen</button></div><div id="jarves_analysis_hints" class="jarves-analysis-hints" aria-live="polite"></div></div></div></section>`;
}

/* ============================= CASE FORM (AKTE) ============================= */
function caseFinancialAssessmentPanel(caseData){
  const record=CASE_FINANCIAL.records.get(caseData.id);
  const loading=CASE_FINANCIAL.loading.has(caseData.id);
  const error=CASE_FINANCIAL.errors.get(caseData.id);
  return `<section class="panel case-financial-assessment">
    <div class="case-financial-heading"><div><div class="eyebrow">Vertraulich · Tier 2 &amp; Tier 3</div><h2>Finanzielle Einschätzung</h2></div><span class="case-financial-lock">Rollenbeschränkter Aktenvermerk</span></div>
    <p>Separate, zugriffsgeschützte Einschätzung zu möglichen finanziellen Folgen dieser Akte. Sie ist nicht Teil des allgemein sichtbaren Aktenstatus.</p>
    ${error?`<div class="case-financial-error" role="alert">${esc(error)}</div>`:''}
    ${loading?'<p role="status">Einschätzung wird geladen …</p>':''}
    <div class="case-financial-grid">
      <label>Geschätzter Betrag
        <div class="case-financial-amount"><input type="number" min="0" step="0.01" id="case_financial_amount" value="${escAttr(record?.estimated_amount??'')}" ${loading?'disabled':''}><select id="case_financial_currency" aria-label="Währung" ${loading?'disabled':''}>${selectOptions(['EUR','CHF','USD','GBP'],record?.currency||'EUR')}</select></div>
      </label>
      <label>Begründung / Annahmen<textarea id="case_financial_notes" rows="3" placeholder="Grundlage, Annahmen und mögliche finanzielle Auswirkungen …" ${loading?'disabled':''}>${esc(record?.assessment_notes||'')}</textarea></label>
    </div>
    <div class="case-financial-footer">
      <small>${record?`Zuletzt gespeichert: ${fmtDateTime(record.updated_at)} · ${esc(record.updated_by_name||'Tier '+record.updated_by_tier)} · Tier ${esc(record.updated_by_tier||'—')}`:'Noch keine Einschätzung gespeichert.'}</small>
      <button class="btn primary" type="button" onclick="saveCaseFinancialAssessment('${escAttr(caseData.id)}')" ${loading?'disabled':''}>Einschätzung speichern</button>
    </div>
  </section>`;
}
function pageCaseForm(existing){
  const c = existing || {
    id:null, stw:null, season:'2026', status:'Neu', createdAt:null,
    event:'', sessionType:'Rennen', incidentLap:'', category:CATEGORIES[0], reportedBy:REPORTED_BY[0],
    teamInvolved:'', driverInvolved:'', teamAffected:'', driverAffected:'',
    description:'', investigationNotes:'', evidenceLink:'', regulationBreach:'', precedent:'',
    hearingHeld:false, decision:DECISIONS[0], decisionDetail:'', penaltyPoints:0,
    licenseStatusAfter:LICENSE_AFTER[0], licenseStatusDetail:'',
    stewardChairman:'', steward2:'', steward3:'', history:[]
  };
  const isNew = !existing;
  if(existing?.archiveWorkflow?.status==='archived'||existing?.status==='Archiviert') return pageArchiveCase(existing.id);
  if(existing&&caseIsInArchive(existing)&&caseSubmissionFor(existing.id)?.status==='signed') return pageArchiveCase(existing.id);
  const canEditDecision=currentTier()>=2&&!c.processCode;
  const stwDisplay = c.stw || nextStw() + ' (Vorschau)';
  const caseCategories=CATEGORIES.includes(c.category)?CATEGORIES:[c.category,...CATEGORIES];
  const caseSessionTypes=SESSION_TYPES.includes(c.sessionType)?SESSION_TYPES:[c.sessionType,...SESSION_TYPES];

  return `
  <div class="pagehead">
    <div><div class="eyebrow">${isNew?'Neue Akte':'Akte bearbeiten'}</div><h1>${c.caseType==='force'?'Force-Vorgang':'Steward-Fall'}</h1></div>
    <div class="actions">
      <button class="btn" onclick="go('cases')">← Zur Übersicht</button>
      ${!isNew&&currentTier()>=2&&!caseIsInArchive(c)?`<button class="btn primary case-close-submit" onclick="closeCaseAndSendToArchive('${escAttr(c.id)}')">Akte schliessen &amp; zum Archiv einsenden</button>`:''}
      ${!isNew&&caseIsInArchive(c)?`<button class="btn gold" onclick="go('archive','${escAttr(c.id)}')">Archivstatus ansehen</button>`:''}
    </div>
  </div>

  <div class="dossier">
    <div class="dossier-head">
      <div><div class="stwlabel">Aktennummer</div><div class="stwno">${esc(stwDisplay)}</div>${c.processCode?`<div class="case-process-reference">Prozess ${esc(c.processCode)} · ${esc(c.processTitle||'')}</div>`:''}</div>
        <div style="text-align:right">
        <div class="stwlabel">Status</div>
        ${isNew ? '<span class="tag open">Neu</span>' : c.processCode?`<span class="tag open">${esc(c.processWorkflow?.approvalStatus||c.status)}</span>`:currentTier()>=2?`<select id="f_status" style="width:auto;">${selectOptions(CASE_STATUS.filter(status=>status!=='Archiviert'), c.status)}</select>`:`<span class="tag open">${esc(c.status)}</span>`}
      </div>
    </div>
    <div class="dossier-body">

      ${caseProcessRequestBanner(c)}
      ${c.processCode?processWorkflowPanel(c):''}
      ${!isNew?caseDocumentsPanel(c):''}
      <div class="sectiontitle">Grunddaten</div>
      <div class="grid cols-3">
        <div class="field"><label>Saison</label><select id="f_season">${selectOptions(['2025','2026','2027'], c.season)}</select></div>
        <div class="field"><label>Grand Prix / Event</label><input list="gplist" id="f_event" type="text" value="${esc(c.event)}" placeholder="z. B. GP Monaco"><datalist id="gplist">${EVENTS.map(e=>`<option value="${esc(e)}">`).join('')}</datalist></div>
        <div class="field"><label>Session</label><select id="f_sessionType">${selectOptions(caseSessionTypes, c.sessionType)}</select></div>
      </div>
      <div class="grid cols-3">
        <div class="field"><label>Zeitpunkt (Runde / Minute)</label><input id="f_incidentLap" type="text" value="${esc(c.incidentLap)}" placeholder="z. B. Runde 34"></div>
        <div class="field"><label>Kategorie</label><select id="f_category">${selectOptions(caseCategories, c.category)}</select></div>
        <div class="field"><label>Meldung durch</label><select id="f_reportedBy">${selectOptions(REPORTED_BY, c.reportedBy)}</select></div>
      </div>

      <div class="sectiontitle">Beteiligte</div>
      <div class="grid cols-2">
        <div class="field"><label>Betroffenes / beschuldigtes Team</label>
          <select id="f_teamInvolved" onchange="onCaseTeamChange('involved')">${teamOptions(c.teamInvolved, true)}</select>
        </div>
        <div class="field"><label>Betroffener Fahrer</label>
          <select id="f_driverInvolved">${driverOptionsForTeam(c.teamInvolved, c.driverInvolved)}</select>
        </div>
        <div class="field"><label>Geschädigtes Team (falls zutreffend)</label>
          <select id="f_teamAffected" onchange="onCaseTeamChange('affected')">${teamOptions(c.teamAffected, true)}</select>
        </div>
        <div class="field"><label>Geschädigter Fahrer (falls zutreffend)</label>
          <select id="f_driverAffected">${driverOptionsForTeam(c.teamAffected, c.driverAffected)}</select>
        </div>
      </div>

      ${jarvesCasePanel(c)}

      <div class="sectiontitle">Sachverhalt</div>
      <div class="field"><label>Beschreibung des Vorfalls</label><textarea id="f_description" placeholder="Objektive Schilderung des Vorfalls …">${esc(c.description)}</textarea></div>
      <div class="grid cols-2">
        <div class="field"><label>Beweismittel (Video-/Telemetrie-Link)</label><input id="f_evidenceLink" type="text" value="${esc(c.evidenceLink)}" placeholder="https://…"></div>
        <div class="field"><label class="checkline" style="margin-top:26px;"><input type="checkbox" id="f_hearingHeld" ${c.hearingHeld?'checked':''}> Anhörung der Beteiligten durchgeführt</label></div>
      </div>
      <div class="field"><label>Untersuchung / Anmerkungen der Stewards</label><textarea id="f_investigationNotes" placeholder="Notizen aus der Untersuchung, Aussagen, Abwägungen …">${esc(c.investigationNotes)}</textarea></div>
      <div class="grid cols-2">
        <div class="field"><label>Klarer Regelverstoß (Artikel-Referenz)</label><input id="f_regulationBreach" type="text" value="${esc(c.regulationBreach)}" placeholder="z. B. Art. 27.3 Sportliches Reglement"></div>
        <div class="field"><label>Vergleichbare frühere Fälle (Präzedenzfall)</label><input id="f_precedent" type="text" value="${esc(c.precedent)}" placeholder="z. B. STW-378945"></div>
      </div>

      ${!isNew&&currentTier()>=2?caseFinancialAssessmentPanel(c):''}
      ${isNew ? '<div class="panel" style="margin-top:26px;margin-bottom:0;"><h2>Akte zuerst <b>anlegen</b></h2><p style="margin:0;color:var(--grey);">Speichere zuerst die Grunddaten und Fallbeschreibung. Ergänze danach Verwarnungen und weitere Unterlagen. Am Ende der Akte kannst du sie zur Prüfung oder Unterschrift einsenden.</p></div>' : c.processCode?'<div class="note">Entscheidungen und Freigaben bei Prozessakten werden ausschließlich über den Zuständigkeits- und Freigabebereich oben dokumentiert.</div>':currentTier()<2?'<div class="note">Tier 1 kann Sachverhalt und Belege ergänzen. Entscheidungen, Statusänderungen und Sanktionen sind der unabhängigen Tier-2-Prüfung vorbehalten.</div>':'<div class="sectiontitle">Entscheidung</div>'}
      ${isNew||c.processCode||!canEditDecision ? '' : `
      <div class="grid cols-2">
        <div class="field"><label>Entscheidung</label><select id="f_decision">${selectOptions(DECISIONS, c.decision)}</select></div>
        <div class="field"><label>Strafpunkte (auf Superlizenz)</label><input id="f_penaltyPoints" type="number" min="0" max="12" value="${c.penaltyPoints||0}"></div>
      </div>
      <div class="field"><label>Detail zur Strafe / Begründung der Entscheidung</label><textarea id="f_decisionDetail" placeholder="z. B. „Fahrer #23 verursachte die Kollision durch verspätetes Bremsen und erhält …“">${esc(c.decisionDetail)}</textarea></div>
      <div class="grid cols-2">
        <div class="field"><label>Status der Fahrlizenz nach diesem Vorfall</label><select id="f_licenseStatusAfter">${selectOptions(LICENSE_AFTER, c.licenseStatusAfter)}</select></div>
        <div class="field"><label>Detail (z. B. Anzahl gesperrter Rennen)</label><input id="f_licenseStatusDetail" type="text" value="${esc(c.licenseStatusDetail)}" placeholder="z. B. 1 Rennen Sperre"></div>
      </div>
      `}

      ${isNew||c.processCode||!canEditDecision ? '' : '<div class="sectiontitle">Unterzeichnende Stewards</div>'}
      ${isNew||c.processCode||!canEditDecision ? '' : `
      <div class="grid cols-3">
        <div class="field"><label>Vorsitzender Steward</label><input id="f_stewardChairman" type="text" value="${esc(c.stewardChairman)}"></div>
        <div class="field"><label>Steward 2</label><input id="f_steward2" type="text" value="${esc(c.steward2)}"></div>
        <div class="field"><label>Steward 3</label><input id="f_steward3" type="text" value="${esc(c.steward3)}"></div>
      </div>
      `}

      ${c.history && c.history.length? `
        <div class="sectiontitle">Änderungsprotokoll</div>
        <table><thead><tr><th>Zeitpunkt</th><th>Ereignis</th></tr></thead><tbody>
        ${c.history.slice().reverse().map(h=>`<tr><td class="pts">${fmtDateTime(h.ts)}</td><td>${esc(h.text)}</td></tr>`).join('')}
        </tbody></table>` : ''}

      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:26px;border-top:1px solid var(--line);padding-top:20px;">
        <button class="btn primary" onclick="saveCase('${c.id||''}', false)">${isNew?'Akte anlegen':'Akte speichern'}</button>
        <button class="btn" onclick="saveCase('${c.id||''}', true)">Speichern &amp; schließen</button>
        ${!isNew? `<button class="btn gold" ${caseBundleAllowed(c)?'':'disabled title="Erst nach Freigabe verfügbar"'} onclick="downloadCaseBundle('${c.id}')">${caseBundleAllowed(c)?'Gesamte Akte als PDF erstellen':'Gesamtakte nach Freigabe verfügbar'}</button>${currentTier()>=1&&caseCanAddWarning(c)?`<button class="btn gold" onclick="go('warningform','${c.id}')">Verwarnung setzen</button>`:''}${!c.processCode?`<button class="btn gold" onclick="openTier3EscalationDialog('${c.id}')">Fall weiterleiten</button>`:''}<button class="btn" onclick="sendCaseDiscordNotification('${c.id}')">An Discord senden</button>` : ''}
        ${!isNew&&currentTier()>=3? `<button class="btn danger" onclick="deleteCase('${c.id}')">Akte / Vorgang endgültig löschen</button>` : ''}
      </div>
      ${!isNew ? `<div class="sectiontitle">Verwarnungen in dieser Akte</div>${c.warningDocuments?.length ? `<table><thead><tr><th>Datum</th><th>Kategorie</th><th>Fahrer</th><th></th></tr></thead><tbody>${c.warningDocuments.map((warning,index)=>`<tr><td>${fmtDate(warning.createdAt)}</td><td>${esc(warning.category)}</td><td>${esc(warning.driverName||'—')}</td><td><button class="btn small gold" onclick="printWarning('${c.id}',${index})">PDF öffnen</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Noch keine schriftliche Verwarnung in dieser Akte abgelegt.</div>'}${caseSubmissionPanel(c)}` : ''}
    </div>
  </div>
  `;
}

function archiveActionPanel(c){
  const finalized=c.archiveWorkflow?.status==='archived'||c.status==='Archiviert';
  const signed=caseSubmissionFor(c.id)?.status==='signed';
  const control=finalized
    ?currentTier()>=3?`<button class="btn danger" onclick="deleteCase('${escAttr(c.id)}')">Akte endgültig löschen</button>`:'<span class="tag archived">Nur Tier 3 kann endgültig löschen</span>'
    :isTier3Manager()&&signed?`<button class="btn primary" onclick="finalizeCaseArchive('${escAttr(c.id)}')">Endgültig archivieren</button>`
    :currentTier()>=3?`<span class="tag invest">${isTier3Manager()?'Unterschrift im Application Center erforderlich':'Abschluss nur durch Tier-3-Manager'}</span>`
    :`<span class="tag invest">Unterschrift durch Tier-3-Manager erforderlich</span>`;
  const description=finalized
    ?'Die Akte ist schreibgeschützt abgelegt. Eine endgültige Löschung bleibt Tier 3 vorbehalten.'
    :signed?'Die Akte wurde im Application Center unterschrieben und kann durch den Tier-3-Manager endgültig archiviert werden.'
    :'Die Akte bleibt bis zur Unterschrift im Application Center bearbeitbar. Danach kann nur ein Tier-3-Manager sie endgültig archivieren.';
  return `<div class="panel archive-action-panel"><div><span class="eyebrow">Archivabschluss · Tier-3-Manager</span><strong>${finalized?'Archiviert':signed?'Unterschrieben':'Zur Archivierung eingereicht'}</strong><p>${description}</p></div><div class="actions">${control}</div></div>`;
}

/* ============================= CASE DOCUMENTS ============================= */
function documentCaseProcessCodes(c){
  return [...new Set([...(Array.isArray(c?.activeProcessCodes)?c.activeProcessCodes:[]), ...(c?.processCode?[c.processCode]:[])])];
}
function documentRowsForCase(caseId){
  return DB.caseDocuments.filter(row=>row.caseId===caseId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
}
function currentDocumentVersions(rows){
  const latest=new Map();
  rows.forEach(row=>{
    const existing=latest.get(row.documentId);
    if(!existing||Number(row.version)>Number(existing.version)) latest.set(row.documentId,row);
  });
  return [...latest.values()];
}
function documentIsComplete(row){
  return ['Freigegeben','Finalisiert'].includes(row.status)&&Boolean(row.pdfPath)&&Array.isArray(row.requiredFor);
}
function completedDocumentsForCase(caseId){
  const latestCompleted=new Map();
  documentRowsForCase(caseId).filter(documentIsComplete).forEach(row=>{
    const previous=latestCompleted.get(row.documentId);
    if(!previous||Number(row.version)>Number(previous.version)) latestCompleted.set(row.documentId,row);
  });
  const signatures=new Set();
  return [...latestCompleted.values()].filter(row=>{
    const values=Object.keys(row.content||{}).sort().map(key=>String(row.content[key]||'').trim()).join('\n');
    const signature=`${row.documentType}:${values}`;
    if(signatures.has(signature)) return false;
    signatures.add(signature);
    return true;
  });
}
function documentRequirementsForCase(c){
  if(c.documentClosureRoute==='early'){
    return EARLY_CLOSURE_REQUIREMENTS.map((title,index)=>({processCode:'EARLY',index:index+1,title,key:`EARLY:${index+1}`}));
  }
  return documentCaseProcessCodes(c).flatMap(processCode=>(DOCUMENT_PROCESS_MATRIX[processCode]||[]).map((title,index)=>({
    processCode,index:index+1,title,key:`${processCode}:${index+1}`
  })));
}
function requirementsMetForCase(c){
  const complete=completedDocumentsForCase(c.id);
  return documentRequirementsForCase(c).map(requirement=>({
    ...requirement,
    document:complete.find(row=>(row.requiredFor||[]).some(ref=>ref.processCode===requirement.processCode&&Number(ref.index)===requirement.index))
  }));
}
function caseDocumentClosureState(c){
  const complete=completedDocumentsForCase(c.id);
  const requirements=requirementsMetForCase(c);
  const missing=requirements.filter(item=>!item.document);
  return {count:complete.length,missing,ready:complete.length>=5&&missing.length===0};
}
function caseDocumentsPanel(c){
  if(!CASE_DOCUMENTS.loaded.has(c.id)&&!CASE_DOCUMENTS.loading.has(c.id)&&!CASE_DOCUMENTS.errorByCase.has(c.id)) loadCaseDocuments(c.id);
  const state=caseDocumentClosureState(c);
  const canClose=state.ready||currentTier()>=3;
  const requirements=requirementsMetForCase(c);
  const rows=documentRowsForCase(c.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  return `<section class="panel case-documents">
    <div class="case-documents-heading"><div><div class="eyebrow">Aktenbestand · PDF-Dokumente</div><h2>Dokumente <b>&amp; Aufgaben</b></h2></div><button class="btn primary" onclick="go('document-create','${esc(c.id)}')">+ Dokument anlegen</button></div>
    <p class="case-document-dialog-title">Dokumentvorgang für Akte <strong>${esc(c.stw)}</strong> anlegen.</p>
    ${CASE_DOCUMENTS.loading.has(c.id)?'<div class="empty">Dokumentbestand wird geladen …</div>':''}
    ${CASE_DOCUMENTS.errorByCase.has(c.id)?`<div class="case-document-error" role="alert">${esc(CASE_DOCUMENTS.errorByCase.get(c.id))}<button class="btn small" onclick="loadCaseDocuments('${esc(c.id)}',true)">Erneut versuchen</button></div>`:''}
    <div class="case-document-counts"><div><strong>Abgeschlossene Dokumente: ${state.count} von mindestens 5</strong></div><div><strong>Pflichtunterlagen: ${requirements.filter(item=>item.document).length} von ${requirements.length} erfüllt</strong></div></div>
    <div class="case-document-process-link case-process-launch"><div><strong>Vorgänge außerhalb der Akte verwalten</strong><span>${currentTier()===3?'Tier 3 kann veröffentlichte Prozesse direkt zuordnen.':'Tier '+currentTier()+' kann veröffentlichte Prozesse einschließlich Tier-3-Prozesse zur Prüfung anfragen.'}</span></div><button class="btn primary" onclick="openCaseProcessDialog('${esc(c.id)}')">Prozess anlegen / anfragen</button><button class="btn small" onclick="go('case-processes','${esc(c.id)}')">Anfragen &amp; Verlauf</button></div>
    <div id="caseProcessDialog" class="case-process-dialog" hidden></div>
    <div class="case-document-process-link"><label for="documentClosureRoute">Abschlussweg</label><select id="documentClosureRoute" onchange="document.getElementById('earlyClosureReason').hidden=this.value!=='early'"><option value="regular" ${c.documentClosureRoute==='early'?'':'selected'}>Regulärer Prozessverlauf</option><option value="early" ${c.documentClosureRoute==='early'?'selected':''}>Frühe Einstellung, Ablehnung oder Zusammenführung</option></select><input id="earlyClosureReason" ${c.documentClosureRoute==='early'?'':'hidden'} value="${esc(c.documentClosureReason||'')}" placeholder="Begründung des frühen Abschlusswegs"><button class="btn small" onclick="saveDocumentClosureRoute('${esc(c.id)}')">Abschlussweg speichern</button></div>
    ${requirements.length?`<details class="case-document-requirements" open><summary>Pflichtunterlagen je aktivem Prozess</summary><div class="table-scroll"><table><thead><tr><th>Prozess</th><th>Pflichtunterlage</th><th>Status</th><th></th></tr></thead><tbody>${requirements.map(item=>`<tr><td>${esc(item.processCode)}</td><td>${esc(item.title)}</td><td>${item.document?`<span class="tag decided">${esc(item.document.status)}</span>`:'<span class="tag open">Offene Aufgabe</span>'}</td><td>${item.document?`<button class="btn small" onclick="go('document-editor','${esc(item.document.id)}')">Öffnen</button>`:`<button class="btn small gold" onclick="createRequirementDocument('${esc(c.id)}','${esc(item.processCode)}',${item.index})">Anlegen</button>`}</td></tr>`).join('')}</tbody></table></div></details>`:'<div class="note">Für diese Akte ist kein Prozess mit einer Pflichtunterlagen-Checkliste hinterlegt. Verknüpfe bei Bedarf einen Prozess.</div>'}
    ${caseDocumentSuggestions(c)}
    <div class="case-document-table-heading"><h3>Dokumentenübersicht</h3><div class="actions"><button class="btn small" ${caseBundleAllowed(c)?'':'disabled title="Erst nach Freigabe verfügbar"'} onclick="downloadCaseBundle('${esc(c.id)}')">${caseBundleAllowed(c)?'Gesamte Akte als PDF':'Gesamtakte nach Freigabe'}</button><button class="btn small" onclick="downloadCaseZip('${esc(c.id)}')">Aktenpaket ZIP</button></div></div>
    ${rows.length?`<div class="table-scroll"><table><thead><tr><th>Dokumentnummer</th><th>Dokumentart / Titel</th><th>Status</th><th>Version</th><th>Ersteller</th><th>Datum</th><th>Freigabe</th><th>PDF</th><th>Aktionen</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${esc(row.documentNumber||row.documentId.slice(0,8))}</td><td>${esc(documentTypeTitle(row.documentType))}<br><small>${esc(row.title||'—')}</small></td><td><span class="tag ${row.status==='Freigegeben'||row.status==='Finalisiert'?'decided':row.status==='Zur Ergänzung zurückgegeben'?'open':'invest'}">${esc(row.status)}</span></td><td>v${Number(row.version)}</td><td>${esc(row.createdByName||'—')}</td><td>${fmtDateTime(row.updatedAt)}</td><td>${esc(row.approvedByName||row.reviewedByName||'—')}</td><td>${row.pdfPath?'<span class="tag decided">Verfügbar</span>':'<span class="tag open">Fehlt</span>'}</td><td class="doc-row-actions"><button class="btn small" onclick="go('document-editor','${esc(row.id)}')">Öffnen</button><button class="btn small gold" onclick="previewCaseDocument('${esc(row.id)}')">Vorschau</button><button class="btn small" onclick="downloadCaseDocument('${esc(row.id)}')">PDF laden</button>${currentTier()>=3?`<button class="btn small danger" onclick="deleteCaseDocument('${esc(c.id)}','${esc(row.documentId)}')">Alle Versionen löschen</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Noch keine Dokumentvorgänge in dieser Akte.</div>'}
    <div class="case-document-close-state ${canClose?'is-ready':'is-blocked'}"><strong>${state.ready?'Abschluss möglich':currentTier()>=3?'Tier-3-Freigabe möglich':'Abschluss gesperrt'}</strong><span>${state.ready?'Mindestens fünf abgeschlossene PDFs und alle Pflichtunterlagen liegen vor.':currentTier()>=3?'Tier 3 kann den Vorgang ohne weitere Dokumentensperre freigeben.':`${Math.max(0,5-state.count)} weitere abgeschlossene PDF-Dokumente und ${state.missing.length} Pflichtunterlage(n) fehlen.`}</span></div>
  </section>`;
}
function openCaseProcessDialog(caseId){
  const c=DB.cases.find(item=>item.id===caseId), modal=document.getElementById('caseProcessDialog');
  if(!c||!modal) return;
  const active=documentCaseProcessCodes(c);
  const pending=DB.caseProcessRequests.filter(item=>item.case_id===caseId&&item.status==='Tier-3-Prüfung ausstehend').map(item=>item.process_code);
  const legacyPending=(c.processLinkRequests||[]).filter(item=>item.status==='Tier-3-Prüfung ausstehend').map(item=>item.processCode);
  const available=processCatalogCategories().flatMap(category=>category.processes)
    .filter(process=>process.isPublished!==false&&!active.includes(process.code)&&!pending.includes(process.code)&&!legacyPending.includes(process.code));
  modal.innerHTML=`<div class="case-process-dialog-panel" role="dialog" aria-modal="true" aria-labelledby="caseProcessDialogTitle">
    <header><div><span class="eyebrow">Akte ${esc(c.stw)}</span><h2 id="caseProcessDialogTitle">Prozess auswählen</h2></div><button class="case-process-dialog-close" type="button" aria-label="Fenster schließen" onclick="closeCaseProcessDialog()">×</button></header>
    <p>${currentTier()===3?'Der ausgewählte Prozess wird direkt mit der Akte verknüpft.':'Der ausgewählte Prozess wird Tier 3 zur Prüfung vorgelegt. Die Anfrage erscheint anschließend oben in der Akte.'}</p>
    <form class="case-process-create" onsubmit="requestCaseProcess(event,'${esc(c.id)}')">
      <div class="field"><label for="caseProcessCode">Veröffentlichter Prozess</label><select id="caseProcessCode" required><option value="">Prozess auswählen …</option>${available.map(process=>`<option value="${esc(process.code)}">${esc(process.code)} · ${esc(process.title)} · ${esc(processAudienceLabel(process))}</option>`).join('')}</select></div>
      <div class="field"><label for="caseProcessReason">Auftrag / Begründung</label><textarea id="caseProcessReason" required maxlength="2000" rows="3" placeholder="Warum ist dieser Prozess für die Akte erforderlich?"></textarea></div>
      <div class="form-actions"><button class="btn" type="button" onclick="closeCaseProcessDialog()">Abbrechen</button><button class="btn primary" type="submit">${currentTier()===3?'Prozess zuordnen':'Prozessanfrage senden'}</button></div>
    </form>
  </div>`;
  modal.hidden=false;
  modal.onclick=event=>{ if(event.target===modal) closeCaseProcessDialog(); };
  modal.querySelector('select')?.focus();
}
function closeCaseProcessDialog(){
  const modal=document.getElementById('caseProcessDialog');
  if(modal){ modal.hidden=true; modal.innerHTML=''; }
}
function caseBundleAllowed(c){
  if(!c) return false;
  if(c.archiveWorkflow?.status==='archived') return true;
  const submission=caseSubmissionFor(c.id);
  if(submission) return ['approved','signed'].includes(submission.status);
  if(c.processCode) return c.processWorkflow?.approvalStatus==='Freigegeben';
  return ['Entschieden','Archiviert'].includes(c.status);
}
function documentTypeTitle(key){
  return ALL_DOCUMENT_TYPES.find(item=>item.key===key)?.title||key||'Dokument';
}
function documentTypeByKey(key){
  return ALL_DOCUMENT_TYPES.find(item=>item.key===key);
}
function documentOptionList(c,search=''){
  const processes=documentCaseProcessCodes(c);
  const requirements=requirementsMetForCase(c).filter(item=>!item.document);
  const requiredKeys=new Set(requirements.map(item=>`${item.processCode}:${item.index}`));
  const allowed=ALL_DOCUMENT_TYPES.filter(type=>
    (!type.managedTemplate||type.isPublished)&&
    (!type.availableTiers||(type.availableTiers||[]).map(Number).includes(currentTier()))&&
    (currentTier()>=3||!type.processCode||processes.includes(type.processCode))&&
    (!search||`${type.title} ${type.description} ${type.group} ${type.processCode||''}`.toLowerCase().includes(search.toLowerCase()))
  );
  return DOCUMENT_GROUPS.map(group=>{
    const items=allowed.filter(item=>item.group===group);
    if(!items.length) return '';
    return `<optgroup label="${esc(group)}">${items.map(item=>{
      const isMissing=item.processCode&&requiredKeys.has(`${item.processCode}:${item.requirementIndex}`);
      const marker=isMissing?' · Pflichtaufgabe':'';
      return `<option value="${esc(item.key)}">${esc(item.title+marker)}</option>`;
    }).join('')}</optgroup>`;
  }).join('');
}
function pageDocumentCreate(caseId){
  const c=DB.cases.find(item=>item.id===caseId);
  if(!c) return '<div class="empty"><b>Akte nicht gefunden</b></div>';
  if(!CASE_DOCUMENTS.loaded.has(caseId)&&!CASE_DOCUMENTS.loading.has(caseId)) loadCaseDocuments(caseId);
  return `<div class="pagehead"><div><div class="eyebrow">${esc(c.stw)} · Dokumentvorgang</div><h1>Dokumentvorgang <b>anlegen</b></h1></div><div class="actions"><button class="btn" onclick="go('caseform','${esc(c.id)}')">← Zur Akte</button></div></div>
  <section class="panel document-create-panel"><h2>Dokumentvorgang für Akte <b>${esc(c.stw)}</b> anlegen</h2><div class="field"><label for="documentTypeSearch">Vorgangs- / Dokumentart suchen</label><input id="documentTypeSearch" type="search" placeholder="Dokumentart, Prozess oder Zweck suchen …" oninput="filterDocumentOptions('${esc(c.id)}')"></div><div class="field"><label for="documentTypeSelect">Vorgangs- / Dokumentart</label><select id="documentTypeSelect" size="9">${documentOptionList(c)}</select></div><div id="documentTypeInfo" class="document-type-info">Wähle eine Dokumentart, um Zweck, Pflichtfelder und Freigabestufe einzusehen.</div><div id="documentRequirementAssignments" class="document-requirement-assignments"></div><div class="actions"><button class="btn primary" onclick="startCaseDocument('${esc(c.id)}')">Dokumentvorgang beginnen</button><button class="btn" onclick="go('caseform','${esc(c.id)}')">Abbrechen</button></div></section>`;
}
function filterDocumentOptions(caseId){
  const c=DB.cases.find(item=>item.id===caseId), select=document.getElementById('documentTypeSelect'), search=document.getElementById('documentTypeSearch')?.value||'';
  if(!c||!select) return;
  select.innerHTML=documentOptionList(c,search);
  showDocumentTypeInfo(caseId);
}
function showDocumentTypeInfo(caseId){
  const type=documentTypeByKey(document.getElementById('documentTypeSelect')?.value), info=document.getElementById('documentTypeInfo');
  const assignments=document.getElementById('documentRequirementAssignments');
  if(!info) return;
  if(!type){ info.textContent='Wähle eine Dokumentart, um Zweck, Pflichtfelder und Freigabestufe einzusehen.'; if(assignments) assignments.innerHTML=''; return; }
  const caseItem=DB.cases.find(item=>item.id===caseId);
  const requiredTier=workflowApprovalTier(type.processCode||caseItem?.processCode||'35');
  const ceoRequired=processNeedsCeoApproval(type.processCode||caseItem?.processCode);
  const approvals=type.requiresApproval?`Unabhängige Freigabe durch Tier ${requiredTier}${ceoRequired?' und CEO':''}.`:'Keine unabhängige Freigabe aus der Dokumentart abgeleitet; bei Entscheidungswirkung gilt die Prozessfreigabe.';
  info.innerHTML=`<p><strong>Wofür wird dieses Dokument benötigt?</strong><br>${esc(type.description)}</p><p><strong>Welche Angaben sind erforderlich?</strong><br>${esc(type.fields.join(' · '))}</p><p><strong>Wer darf es erstellen?</strong><br>${currentTier()>=3?'Tier 3 kann Dokumente zu jedem Katalogprozess in dieser Akte anlegen.':'Bearbeitungsberechtigte der Akte nach Tier-Zuständigkeit.'} Die Erstellung verleiht keine Entscheidungsbefugnis.</p><p><strong>Welche Freigabe ist erforderlich?</strong><br>${esc(approvals)}</p>`;
  if(assignments){
    const matches=requirementsMetForCase(caseItem).filter(item=>!item.document);
    assignments.innerHTML=matches.length?`<details><summary>Pflichtunterlagen ausdrücklich zuordnen</summary><fieldset><legend>Nur zuordnen, wenn dieses Dokument die Unterlage inhaltlich vollständig abdeckt</legend>${matches.map(item=>`<label class="checkline"><input type="checkbox" name="documentRequirement" value="${esc(item.key)}" ${type.processCode===item.processCode&&type.requirementIndex===item.index||item.title===type.title?'checked':''}> ${esc(item.processCode)} · ${esc(item.title)}</label>`).join('')}</fieldset></details>`:'';
  }
}
async function loadCaseDocuments(caseId,force=false){
  if(!SUPABASE.client||CASE_DOCUMENTS.loading.has(caseId)||CASE_DOCUMENTS.loaded.has(caseId)&&!force) return;
  CASE_DOCUMENTS.loading.add(caseId);
  CASE_DOCUMENTS.errorByCase.delete(caseId);
  try{
    const result=await SUPABASE.client.from('zfc_case_documents').select('*').eq('case_id',caseId).order('created_at',{ascending:true});
    if(result.error) throw result.error;
    DB.caseDocuments=DB.caseDocuments.filter(row=>row.caseId!==caseId).concat((result.data||[]).map(documentFromRow));
    const rowIds=(result.data||[]).map(row=>row.id);
    DB.caseDocumentEvents=DB.caseDocumentEvents.filter(event=>!rowIds.includes(event.documentRowId));
    if(rowIds.length){
      const eventResult=await SUPABASE.client.from('zfc_case_document_events').select('*').in('document_row_id',rowIds).order('created_at',{ascending:false});
      if(eventResult.error) throw eventResult.error;
      DB.caseDocumentEvents.push(...eventResult.data.map(row=>({
        id:row.id,documentRowId:row.document_row_id,eventType:row.event_type,actorName:row.actor_name,
        actorTier:Number(row.actor_tier),details:row.details,createdAt:row.created_at
      })));
    }
    syncDocumentTemplateTypes();
    CASE_DOCUMENTS.loaded.add(caseId);
  }catch(error){
    CASE_DOCUMENTS.errorByCase.set(caseId,`Dokumentbestand konnte nicht sicher geladen werden: ${error.message||error}`);
    console.error('Case documents load failed',error);
  }finally{
    CASE_DOCUMENTS.loading.delete(caseId);
    const openDocument=ROUTE.page==='document-editor'?DB.caseDocuments.find(row=>row.id===ROUTE.id):null;
    if(['caseform','document-create'].includes(ROUTE.page)&&ROUTE.id===caseId||ROUTE.page==='archive'&&ROUTE.id===caseId||openDocument?.caseId===caseId) render();
  }
}
function documentFromRow(row){
  return {
    id:row.id,documentId:row.document_id,version:Number(row.version),caseId:row.case_id,processCode:row.process_code||'',
    documentType:row.document_type,title:row.title||'',status:row.status,content:row.content||{},
    recordSnapshot:row.record_snapshot||{},requiredFor:Array.isArray(row.required_for)?row.required_for:[],
    requiresApproval:Boolean(row.requires_approval),requiredTier:Number(row.required_tier||2),
    requiresCeo:Boolean(row.requires_ceo),createdBy:row.created_by,createdByName:row.created_by_name||'',
    createdByTier:Number(row.created_by_tier||0),reviewedBy:row.reviewed_by||'',reviewedByName:row.reviewed_by_name||'',
    approvedBy:row.approved_by||'',approvedByName:row.approved_by_name||'',reviewNote:row.review_note||'',
    pdfPath:row.pdf_path||'',pdfGeneratedAt:row.pdf_generated_at||'',revision:Number(row.revision||0),
    documentNumber:row.document_number||'',createdAt:row.created_at,updatedAt:row.updated_at,
    previousDocumentId:row.previous_document_id||''
  };
}
function documentToRow(doc){
  return {
    id:doc.id,document_id:doc.documentId,version:doc.version,case_id:doc.caseId,process_code:doc.processCode||null,
    document_type:doc.documentType,title:doc.title||'',status:doc.status,content:doc.content||{},
    record_snapshot:doc.recordSnapshot||{},required_for:doc.requiredFor||[],requires_approval:Boolean(doc.requiresApproval),
    required_tier:doc.requiredTier,requires_ceo:Boolean(doc.requiresCeo),created_by:doc.createdBy,
    created_by_name:doc.createdByName,created_by_tier:doc.createdByTier,reviewed_by:doc.reviewedBy||null,
    reviewed_by_name:doc.reviewedByName||null,approved_by:doc.approvedBy||null,approved_by_name:doc.approvedByName||null,
    review_note:doc.reviewNote||'',pdf_path:doc.pdfPath||null,pdf_generated_at:doc.pdfGeneratedAt||null,
    revision:doc.revision,document_number:doc.documentNumber||'',previous_document_id:doc.previousDocumentId||null
  };
}
function documentSnapshot(c){
  return {
    caseNumber:c.stw||'',processCode:c.processCode||'',processTitle:c.processTitle||'',
    league:c.league||'ZFC Racing',division:driverById(c.driverInvolved)?.division||'',
    title:c.category||c.event||'',participants:[driverName(driverById(c.driverInvolved)),driverName(driverById(c.driverAffected))].filter(name=>name&&name!=='—'),
    author:AUTH.profile?.display_name||AUTH.profile?.email||'',caseOwner:c.processWorkflow?.createdByName||'',
    event:c.event||'',session:c.sessionType||'',eventTime:c.incidentLap||'',ruleVersion:c.ruleVersion||'Unbekannt',
    processVersion:c.processVersion||'Unbekannt',regulation:c.regulationBreach||'',description:c.description||''
  };
}
function documentCanCreate(c,processCode='',type=null){
  const actor=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const workflow=c.processWorkflow||{};
  if(currentTier()===0) return false;
  if(type?.availableTiers&&!type.availableTiers.map(Number).includes(currentTier())) return false;
  if(currentTier()>=3) return true;
  if(String(type?.key||'').startsWith('template-')) return true;
  if(processCode&&processCode!==c.processCode){
    return currentTier()===1?canStartProcess(processCode):currentTier()>=workflowApprovalTier(processCode);
  }
  if(c.processCode&&workflow.ownerTier&&Number(workflow.ownerTier)!==currentTier()) return false;
  if(c.processCode&&workflow.createdById===actor&&workflow.approvalStatus!=='Noch nicht vorgelegt'&&workflow.approvalStatus!=='Zur Ergänzung zurückgegeben') return false;
  return true;
}
async function startCaseDocument(caseId){
  const c=DB.cases.find(item=>item.id===caseId), type=documentTypeByKey(document.getElementById('documentTypeSelect')?.value);
  if(!c||!type){ showAccessNotice('Bitte Akte und eine gültige Dokumentart auswählen.'); return; }
  if(!SUPABASE.client){ showAccessNotice('Dokumente können ohne sichere Supabase-Verbindung nicht gespeichert werden.'); return; }
  if(!documentCanCreate(c,type.processCode||c.processCode||'',type)){ showAccessNotice('Deine Tier-Stufe ist für die aktuelle Bearbeitung dieser Akte oder dieses Formulars nicht freigegeben.'); return; }
  const selected=[...document.querySelectorAll('input[name="documentRequirement"]:checked')].map(input=>input.value);
  const requiredFor=selected.map(key=>{
    const [processCode,index]=key.split(':');
    return {processCode,index:Number(index)};
  });
  if(type.processCode&&type.requirementIndex&&!requiredFor.some(ref=>ref.processCode===type.processCode&&ref.index===type.requirementIndex)){
    requiredFor.push({processCode:type.processCode,index:type.requirementIndex});
  }
  const matching=requirementsMetForCase(c).filter(item=>requiredFor.some(ref=>ref.processCode===item.processCode&&ref.index===item.index));
  if(matching.some(item=>item.document)){ showAccessNotice('Diese Pflichtunterlage ist bereits durch ein aktuelles, abgeschlossenes Dokument erfüllt. Erstelle bei einer notwendigen Änderung eine neue Version.'); return; }
  const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const latest=currentDocumentVersions(documentRowsForCase(caseId)).find(row=>row.documentType===type.key);
  if(latest&&!documentIsComplete(latest)){ go('document-editor',latest.id); return; }
  const doc={
    id:uid(),documentId:latest?.documentId||uid(),version:latest?Number(latest.version)+1:1,
    caseId,processCode:type.processCode||c.processCode||'',documentType:type.key,title:type.title,
    status:'Entwurf',content:{},recordSnapshot:documentSnapshot(c),requiredFor,
    requiresApproval:Boolean(type.requiresApproval),    requiredTier:Number(workflowApprovalTier(type.processCode||c.processCode||'35')),
    requiresCeo:Boolean(processNeedsCeoApproval(type.processCode||c.processCode)&&type.requiresApproval),
    createdBy:actorId,createdByName:AUTH.profile?.display_name||AUTH.profile?.email||'',
    createdByTier:currentTier(),reviewedBy:'',reviewedByName:'',approvedBy:'',approvedByName:'',
    reviewNote:'',pdfPath:'',pdfGeneratedAt:'',revision:0,documentNumber:`${c.stw}-D-${String(DB.caseDocuments.filter(row=>row.caseId===caseId).length+1).padStart(3,'0')}`,
    createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),previousDocumentId:latest?.id||''
  };
  let inserted=false;
  try{
    const result=await SUPABASE.client.from('zfc_case_documents').insert(documentToRow(doc)).select('*').single();
    if(result.error) throw result.error;
    Object.assign(doc,documentFromRow(result.data));
    DB.caseDocuments.push(doc);
    inserted=true;
    try{
      await storeCaseDocumentPdf(doc);
    }catch(error){
      console.error('Initial case document PDF save failed',error);
      go('document-editor',doc.id);
      showAccessNotice(`Dokument wurde angelegt, aber das PDF konnte nicht in der Akte gespeichert werden: ${error.message||error}`);
      return;
    }
    go('document-editor',doc.id);
  }catch(error){
    showAccessNotice(`${inserted?'Dokument wurde angelegt, aber die PDF-Aktualisierung ist fehlgeschlagen':'Dokumententwurf konnte nicht gespeichert werden'}: ${error.message||error}`);
    console.error('Case document creation failed',error);
  }
}
async function createRequirementDocument(caseId,processCode,index){
  if(processCode==='EARLY'){
    const title=EARLY_CLOSURE_REQUIREMENTS[index-1], type=ALL_DOCUMENT_TYPES.find(item=>item.title===title);
    if(type) await startCaseDocumentWithType(caseId,type);
    else showAccessNotice(`Frühabschluss-Unterlage ${index} fehlt im Dokumentkatalog.`);
    return;
  }
  const type=ALL_DOCUMENT_TYPES.find(item=>item.processCode===processCode&&item.requirementIndex===index);
  if(!type){ showAccessNotice(`Pflichtdokument für ${processCode} wurde nicht gefunden.`); return; }
  await startCaseDocumentWithType(caseId,type);
}
async function startCaseDocumentWithType(caseId,type){
  const c=DB.cases.find(item=>item.id===caseId);
  if(!c||!SUPABASE.client) return;
  if(!documentCanCreate(c,type.processCode||c.processCode||'',type)){ showAccessNotice('Deine Tier-Stufe ist für die aktuelle Bearbeitung dieser Akte oder dieses Formulars nicht freigegeben.'); return; }
  const requirement=requirementsMetForCase(c).find(item=>item.title===type.title&&(item.processCode==='EARLY'||item.processCode===type.processCode&&item.index===type.requirementIndex));
  const fulfilled=requirement?.document;
  if(fulfilled){ showAccessNotice('Diese Pflichtunterlage ist bereits erfüllt. Verwende „Neue Version erstellen“, wenn eine Korrektur erforderlich ist.'); return; }
  const latest=currentDocumentVersions(documentRowsForCase(caseId)).find(row=>row.documentType===type.key);
  if(latest&&!documentIsComplete(latest)){ go('document-editor',latest.id); return; }
  const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const doc={
    id:uid(),documentId:latest?.documentId||uid(),version:latest?Number(latest.version)+1:1,
    caseId,processCode:type.processCode||c.processCode||'',documentType:type.key,title:type.title,status:'Entwurf',
    content:{},recordSnapshot:documentSnapshot(c),requiredFor:[requirement?{processCode:requirement.processCode,index:requirement.index}:type.processCode&&type.requirementIndex?{processCode:type.processCode,index:type.requirementIndex}:null].filter(Boolean),
    requiresApproval:Boolean(type.requiresApproval),requiredTier:Number(workflowApprovalTier(type.processCode||c.processCode||'35')),
    requiresCeo:Boolean(processNeedsCeoApproval(type.processCode||c.processCode)&&type.requiresApproval),createdBy:actorId,
    createdByName:AUTH.profile?.display_name||AUTH.profile?.email||'',createdByTier:currentTier(),
    reviewedBy:'',reviewedByName:'',approvedBy:'',approvedByName:'',reviewNote:'',pdfPath:'',pdfGeneratedAt:'',
    revision:0,documentNumber:`${c.stw}-D-${String(DB.caseDocuments.filter(row=>row.caseId===caseId).length+1).padStart(3,'0')}`,
    createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),previousDocumentId:latest?.id||''
  };
  let inserted=false;
  try{
    const result=await SUPABASE.client.from('zfc_case_documents').insert(documentToRow(doc)).select('*').single();
    if(result.error) throw result.error;
    Object.assign(doc,documentFromRow(result.data)); DB.caseDocuments.push(doc);
    inserted=true;
    try{
      await storeCaseDocumentPdf(doc);
    }catch(error){
      console.error('Initial required-document PDF save failed',error);
      go('document-editor',doc.id);
      showAccessNotice(`Pflichtdokument wurde angelegt, aber das PDF konnte nicht in der Akte gespeichert werden: ${error.message||error}`);
      return;
    }
    go('document-editor',doc.id);
  }catch(error){
    showAccessNotice(`${inserted?'Pflichtdokument wurde angelegt, aber die PDF-Aktualisierung ist fehlgeschlagen':'Pflichtdokument konnte nicht gespeichert werden'}: ${error.message||error}`);
    console.error('Required case document creation failed',error);
  }
}
function documentInputKey(label,index){
  return `${String(index+1).padStart(2,'0')}_${label.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')}`;
}
function documentFieldValue(doc,index,label){
  return doc.content[documentInputKey(label,index)]||'';
}
function pageDocumentEditor(rowId){
  const doc=DB.caseDocuments.find(row=>row.id===rowId);
  if(!doc){
    if(!CASE_DOCUMENTS.loading.has(`doc:${rowId}`)) loadDocumentById(rowId);
    return `<div class="pagehead"><div><div class="eyebrow">Dokumentvorgang</div><h1>Dokument wird geladen</h1></div></div><div class="panel">Berechtigter Dokumentzugriff wird geprüft …</div>`;
  }
  const c=DB.cases.find(item=>item.id===doc.caseId), type=documentTypeByKey(doc.documentType);
  if(!c||!type) return '<div class="empty"><b>Akte oder Dokumentart nicht verfügbar.</b></div>';
  const canEdit=['Entwurf','Zur Ergänzung zurückgegeben'].includes(doc.status)&&(currentTier()>=3||doc.createdBy===(AUTH.profile?.id||AUTH.session?.user?.id))&&documentCanCreate(c,doc.processCode||c.processCode||'');
  const canReview=doc.status==='Zur Prüfung'&&documentCanApprove(doc,c);
  const snapshot=doc.recordSnapshot||{};
  const events=DB.caseDocumentEvents.filter(event=>event.documentRowId===doc.id);
  const fields=type.fields.map((label,index)=>{
    const value=documentFieldValue(doc,index,label);
    return `<div class="field"><label for="docField${index}">${esc(label)}${canEdit?' *':''}</label><textarea id="docField${index}" data-document-field="${esc(documentInputKey(label,index))}" ${canEdit?'':'readonly'}>${esc(value)}</textarea></div>`;
  }).join('');
  return `<div class="pagehead"><div><div class="eyebrow">${esc(c.stw)} · ${esc(doc.documentNumber)}</div><h1>${esc(type.title)}</h1></div><div class="actions"><button class="btn" onclick="go('caseform','${esc(c.id)}')">← Zur Akte</button>${doc.pdfPath?`<button class="btn gold" onclick="downloadCaseDocument('${esc(doc.id)}')">PDF herunterladen</button>`:''}</div></div>
  <section class="panel document-editor">
    <div class="document-editor-meta"><span class="tag ${doc.status==='Freigegeben'||doc.status==='Finalisiert'?'decided':'invest'}">${esc(doc.status)}</span><span>Version ${doc.version}</span><span>${esc(doc.processCode||c.processCode||'Kein Prozess')}</span><span>${esc(doc.documentNumber)}</span><span>${doc.pdfPath?'PDF gespeichert':'PDF noch nicht erzeugt'}</span></div>
    <div class="document-snapshot"><h2>Übernommene Aktenangaben <small>schreibgeschützt · Stand bei Anlegung</small></h2><div class="grid cols-3">${[['Aktennummer',snapshot.caseNumber],['Prozesskennung',snapshot.processCode],['Liga',snapshot.league],['Abteilung',snapshot.division],['Titel',snapshot.title],['Beteiligte',(snapshot.participants||[]).join(', ')],['Bearbeiter',snapshot.author],['Ereignis',snapshot.event],['Ereigniszeitpunkt',snapshot.eventTime],['Regelversion',snapshot.ruleVersion],['Prozessversion',snapshot.processVersion]].map(([label,value])=>`<div><span>${esc(label)}</span><strong>${esc(value||'—')}</strong></div>`).join('')}</div><p>Freigegebene historische Angaben werden nicht mit aktuellen Aktenwerten überschrieben.</p></div>
    <div class="document-form-head"><h2>${esc(doc.title)}</h2><span>Pflichtfelder sind mit * markiert</span></div>
    <div class="document-form-fields">${fields}</div>
    ${type.template==='conversation'?`<div class="field"><label for="docAddendum">Nachtrag / Berichtigung (separater Eintrag)</label><textarea id="docAddendum" placeholder="Später dokumentierte Berichtigung oder Ergänzung">${esc(doc.content.addendum||'')}</textarea></div>`:''}
    <div class="document-signoff"><strong>Erstellt von:</strong> ${esc(doc.createdByName||'—')} · Tier ${doc.createdByTier} · ${fmtDateTime(doc.createdAt)}${doc.reviewedByName?`<br><strong>Geprüft von:</strong> ${esc(doc.reviewedByName)}`:''}${doc.approvedByName?`<br><strong>Freigegeben von:</strong> ${esc(doc.approvedByName)}`:''}${doc.reviewNote?`<br><strong>Prüfvermerk:</strong> ${esc(doc.reviewNote)}`:''}</div>
    <details class="document-audit"><summary>Prüf- und Freigabeereignisse</summary>${events.length?`<ol>${events.map(event=>`<li><time>${fmtDateTime(event.createdAt)}</time><strong>${esc(event.eventType)}</strong><span>${esc(event.actorName)} · Tier ${event.actorTier}</span><p>${esc(event.details)}</p></li>`).join('')}</ol>`:'<div class="empty">Noch keine Ereignisse geladen.</div>'}</details>
    <div id="documentEditorError" class="case-document-error" role="alert"></div>
    <div class="actions document-editor-actions">
      ${canEdit?`<button class="btn" onclick="saveCaseDocument('${esc(doc.id)}',false)">Entwurf speichern</button><button class="btn gold" onclick="saveCaseDocument('${esc(doc.id)}',true)">Speichern &amp; PDF aktualisieren</button>${doc.status==='Zur Ergänzung zurückgegeben'?`<button class="btn primary" onclick="submitCaseDocument('${esc(doc.id)}')">Erneut zur Prüfung senden</button>`:doc.requiresApproval&&currentTier()<3?`<button class="btn primary" onclick="submitCaseDocument('${esc(doc.id)}')">Zur Prüfung senden</button>`:`<button class="btn primary" onclick="finalizeCaseDocument('${esc(doc.id)}')">Finalisieren &amp; PDF speichern</button>`}`:''}
      ${canReview?`<button class="btn primary" onclick="approveCaseDocument('${esc(doc.id)}')">${doc.requiresCeo?'CEO-Freigabe erteilen':'Freigeben'}</button><button class="btn" onclick="returnCaseDocument('${esc(doc.id)}')">Zur Ergänzung zurückgeben</button>`:''}
      ${doc.pdfPath?`<button class="btn" onclick="previewCaseDocument('${esc(doc.id)}')">Vorschau</button>`:''}
      ${currentTier()>=3?`<button class="btn danger" onclick="deleteCaseDocument('${esc(c.id)}','${esc(doc.documentId)}')">Dokument mit allen Versionen löschen</button>`:''}
      ${['Freigegeben','Finalisiert','Ersetzt'].includes(doc.status)?`<button class="btn gold" onclick="createNewDocumentVersion('${esc(doc.id)}')">Neue Version erstellen</button>`:''}
    </div>
  </section>`;
}
async function loadDocumentById(rowId){
  CASE_DOCUMENTS.loading.add(`doc:${rowId}`);
  try{
    const result=await SUPABASE.client.from('zfc_case_documents').select('*').eq('id',rowId).single();
    if(result.error) throw result.error;
    const doc=documentFromRow(result.data);
    DB.caseDocuments=DB.caseDocuments.filter(row=>row.id!==rowId).concat(doc);
    CASE_DOCUMENTS.loading.delete(`doc:${rowId}`);
    if(ROUTE.page==='document-editor'&&ROUTE.id===rowId) render();
    await loadCaseDocuments(doc.caseId,true);
  }catch(error){
    CASE_DOCUMENTS.loading.delete(`doc:${rowId}`);
    showAccessNotice(`Dokument kann nicht geöffnet werden: ${error.message||error}`);
    console.error('Case document load failed',error);
    go('dashboard');
  }
}
function readDocumentForm(doc){
  const type=documentTypeByKey(doc.documentType), content={};
  type.fields.forEach((label,index)=>{
    content[documentInputKey(label,index)]=document.getElementById(`docField${index}`)?.value.trim()||'';
  });
  const addendum=document.getElementById('docAddendum');
  if(addendum) content.addendum=addendum.value.trim();
  return content;
}
function documentMissingFields(type,content){
  return type.fields.filter((label,index)=>!String(content[documentInputKey(label,index)]||'').trim());
}
async function saveCaseDocument(rowId,generatePdf){
  const doc=DB.caseDocuments.find(row=>row.id===rowId), errorNode=document.getElementById('documentEditorError');
  if(!doc||CASE_DOCUMENTS.saving) return false;
  const content=readDocumentForm(doc), type=documentTypeByKey(doc.documentType);
  const missing=generatePdf?documentMissingFields(type,content):[];
  if(missing.length){ if(errorNode) errorNode.textContent=`Bitte diese Pflichtfelder ausfüllen: ${missing.join(', ')}`; return false; }
  const oldRevision=doc.revision;
  const next={...doc,content,updatedAt:new Date().toISOString(),revision:oldRevision+1};
  CASE_DOCUMENTS.saving=true;
  if(errorNode) errorNode.textContent='';
  try{
    const path=await generateAndStoreDocumentPdf(next,doc.status);
    const saved=await SUPABASE.client.from('zfc_case_documents')
      .update({...documentToRow({...next,pdfPath:path,pdfGeneratedAt:new Date().toISOString()}),revision:oldRevision+1})
      .eq('id',rowId).eq('revision',oldRevision).select('*').single();
    if(saved.error) throw saved.error;
    Object.assign(doc,documentFromRow(saved.data));
    render();
    return true;
  }catch(error){
    const message=error.code==='PGRST116'||/revision|0 rows/i.test(error.message||'')?'Der Entwurf wurde gleichzeitig an anderer Stelle geändert. Deine Eingaben sind noch im Formular; lade die neueste Version und übertrage deine Änderungen erneut.':`Speichern fehlgeschlagen: ${error.message||error}`;
    if(errorNode) errorNode.textContent=message;
    else showAccessNotice(message);
    console.error('Case document save failed',error);
    return false;
  }finally{
    CASE_DOCUMENTS.saving=false;
  }
}
function scheduleDocumentAutosave(rowId){
  clearTimeout(scheduleDocumentAutosave.timer);
  scheduleDocumentAutosave.timer=setTimeout(()=>saveCaseDocument(rowId,false),900);
}
async function submitCaseDocument(rowId){
  const doc=DB.caseDocuments.find(row=>row.id===rowId), c=DB.cases.find(item=>item.id===doc?.caseId);
  if(!doc||!c) return;
  if(!doc.requiresApproval){ showAccessNotice('Für dieses Dokument ist keine unabhängige Freigabe erforderlich. Finalisiere es direkt.'); return; }
  if(documentMissingFields(documentTypeByKey(doc.documentType),readDocumentForm(doc)).length){ await saveCaseDocument(rowId,false); showAccessNotice('Bitte alle Pflichtfelder ausfüllen, bevor du es zur Prüfung sendest.'); return; }
  const saved=await saveCaseDocument(rowId,true);
  if(!saved||!doc.pdfPath){ showAccessNotice('Die PDF-Datei wurde nicht erfolgreich gespeichert. Das Dokument bleibt ein Entwurf.'); return; }
  try{
    const result=await SUPABASE.client.from('zfc_case_documents').update({status:'Zur Prüfung',revision:doc.revision+1}).eq('id',doc.id).eq('revision',doc.revision).select('*').single();
    if(result.error) throw result.error;
    Object.assign(doc,documentFromRow(result.data));
    await storeCaseDocumentPdf(doc);
    await loadCaseDocuments(doc.caseId,true); render();
  }catch(error){ documentEditorError(`Übergabe zur Prüfung fehlgeschlagen: ${error.message||error}`); }
}
function documentCanApprove(doc,c){
  const actor=AUTH.profile?.id||AUTH.session?.user?.id||'', workflow=c.processWorkflow||{};
  if(currentTier()>=3) return true;
  if(actor===doc.createdBy||actor===workflow.createdById) return false;
  if(doc.requiresCeo) return isCeoProfile()&&(doc.processCode!==c.processCode||workflow.approvalStatus==='CEO-Entscheidung ausstehend');
  if(doc.processCode&&doc.processCode!==c.processCode) return currentTier()===doc.requiredTier;
  return currentTier()>=doc.requiredTier&&Number(workflow.ownerTier||doc.requiredTier)===currentTier();
}
async function finalizeCaseDocument(rowId){
  const doc=DB.caseDocuments.find(row=>row.id===rowId);
  if(!doc||doc.requiresApproval&&currentTier()<3){ showAccessNotice('Dieses Dokument erfordert eine unabhängige Freigabe; Finalisieren ist nicht zulässig.'); return; }
  const saved=await saveCaseDocument(rowId,false);
  if(!saved) return;
  try{
    const path=await generateAndStoreDocumentPdf(doc,'Finalisiert');
    const result=await SUPABASE.client.from('zfc_case_documents').update({status:'Finalisiert',pdf_path:path,pdf_generated_at:new Date().toISOString(),revision:doc.revision+1}).eq('id',doc.id).eq('revision',doc.revision).select('*').single();
    if(result.error) throw result.error;
    Object.assign(doc,documentFromRow(result.data)); await markPreviousDocumentReplaced(doc); await loadCaseDocuments(doc.caseId,true); render();
  }catch(error){ documentEditorError(`Finalisierung fehlgeschlagen: ${error.message||error}`); }
}
async function approveCaseDocument(rowId){
  const doc=DB.caseDocuments.find(row=>row.id===rowId), c=DB.cases.find(item=>item.id===doc?.caseId);
  if(!doc||!c||!documentCanApprove(doc,c)){ showAccessNotice('Freigabe abgelehnt: erforderliche Tier-Stufe, CEO-Kennzeichnung oder Vier-Augen-Prinzip nicht erfüllt.'); return; }
  if(!doc.pdfPath){ showAccessNotice('Vor der Freigabe muss eine PDF-Datei erfolgreich erstellt und gespeichert sein.'); return; }
  const actor=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const name=AUTH.profile?.display_name||AUTH.profile?.email||'';
  try{
    const finalDocument={...doc,approvedBy:actor,approvedByName:name};
    const path=await generateAndStoreDocumentPdf(finalDocument,'Freigegeben');
    const result=await SUPABASE.client.from('zfc_case_documents').update({
      status:'Freigegeben',approved_by:actor,approved_by_name:name,reviewed_by:actor,reviewed_by_name:name,
      pdf_path:path,pdf_generated_at:new Date().toISOString(),revision:doc.revision+1
    }).eq('id',doc.id).eq('revision',doc.revision).select('*').single();
    if(result.error) throw result.error;
    Object.assign(doc,documentFromRow(result.data)); await markPreviousDocumentReplaced(doc); await loadCaseDocuments(doc.caseId,true); render();
  }catch(error){ documentEditorError(`Freigabe fehlgeschlagen: ${error.message||error}`); }
}
async function markPreviousDocumentReplaced(doc){
  if(!doc.previousDocumentId) return;
  const previous=DB.caseDocuments.find(row=>row.id===doc.previousDocumentId);
  if(!previous||!['Freigegeben','Finalisiert'].includes(previous.status)) return;
  const result=await SUPABASE.client.from('zfc_case_documents').update({status:'Ersetzt',revision:previous.revision+1})
    .eq('id',previous.id).eq('revision',previous.revision).select('*').single();
  if(result.error) throw result.error;
  Object.assign(previous,documentFromRow(result.data));
}
async function returnCaseDocument(rowId){
  const doc=DB.caseDocuments.find(row=>row.id===rowId), c=DB.cases.find(item=>item.id===doc?.caseId);
  const reason=window.prompt('Welche konkrete Ergänzung ist erforderlich?');
  if(!reason?.trim()) return;
  if(!doc||!c||!documentCanApprove(doc,c)){ showAccessNotice('Zurückgabe ist nur durch die zuständige unabhängige Prüfstufe möglich.'); return; }
  try{
    const result=await SUPABASE.client.from('zfc_case_documents').update({
      status:'Zur Ergänzung zurückgegeben',reviewed_by:AUTH.profile?.id||AUTH.session?.user?.id,
      reviewed_by_name:AUTH.profile?.display_name||AUTH.profile?.email||'',review_note:reason.trim(),revision:doc.revision+1
    }).eq('id',doc.id).eq('revision',doc.revision).select('*').single();
    if(result.error) throw result.error;
    Object.assign(doc,documentFromRow(result.data));
    await storeCaseDocumentPdf(doc);
    await loadCaseDocuments(doc.caseId,true); render();
  }catch(error){ documentEditorError(`Rückgabe fehlgeschlagen: ${error.message||error}`); }
}
function documentEditorError(message){
  const node=document.getElementById('documentEditorError');
  if(node) node.textContent=message; else showAccessNotice(message);
}
async function createNewDocumentVersion(rowId){
  const previous=DB.caseDocuments.find(row=>row.id===rowId), c=DB.cases.find(item=>item.id===previous?.caseId);
  if(!previous||!c||!documentCanCreate(c)) { showAccessNotice('Für eine neue Version fehlt die Bearbeitungsberechtigung.'); return; }
  const next={...previous,id:uid(),version:previous.version+1,status:'Entwurf',content:{...previous.content},
    createdBy:AUTH.profile?.id||AUTH.session?.user?.id,createdByName:AUTH.profile?.display_name||AUTH.profile?.email||'',
    createdByTier:currentTier(),reviewedBy:'',reviewedByName:'',approvedBy:'',approvedByName:'',reviewNote:'',
    pdfPath:'',pdfGeneratedAt:'',revision:0,previousDocumentId:previous.id,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  try{
    const result=await SUPABASE.client.from('zfc_case_documents').insert(documentToRow(next)).select('*').single();
    if(result.error) throw result.error;
    Object.assign(next,documentFromRow(result.data)); DB.caseDocuments.push(next);
    await storeCaseDocumentPdf(next);
    go('document-editor',next.id);
  }catch(error){ showAccessNotice(`Neue Version konnte nicht angelegt werden: ${error.message||error}`); }
}
async function generateAndStoreDocumentPdf(doc,status){
  if(!window.jspdf?.jsPDF) throw new Error('PDF-Engine nicht verfügbar. Bitte Seite neu laden.');
  const c=DB.cases.find(item=>item.id===doc.caseId), type=documentTypeByKey(doc.documentType);
  const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const pageWidth=210, left=18, right=192;
  let y=18;
  pdf.setFont('helvetica','bold'); pdf.setFontSize(18); pdf.setTextColor(200,16,46); pdf.text('ZFC RACING',left,y);
  pdf.setFont('helvetica','normal'); pdf.setFontSize(9); pdf.setTextColor(70,70,70); pdf.text('STEWARD OFFICE · '+(doc.recordSnapshot.division||'Racing Operations'),left, y+6);
  pdf.setFont('helvetica','bold'); pdf.setFontSize(17); pdf.setTextColor(20,20,20);
  y+=20;
  pdf.text(type.title,left,y);
  pdf.setDrawColor(200,16,46); pdf.setLineWidth(1); pdf.line(left,y+3,right,y+3); y+=11;
  const meta=[
    ['Akte',c?.stw||doc.recordSnapshot.caseNumber],['Dokumentnummer',doc.documentNumber],
    ['Prozesskennung',doc.processCode||'—'],['Version',`v${doc.version}`],['Status',status==='Entwurf'?'ENTWURF':status],
    ['Vertraulichkeit','INTERN · VERTRAULICH'],['Ersteller',`${doc.createdByName} · ${fmtDateTime(doc.createdAt)}`],
    ['Freigabe',doc.approvedByName||'Nicht erforderlich / ausstehend']
  ];
  pdf.setFontSize(9); pdf.setTextColor(60,60,60);
  meta.forEach(([label,value])=>{
    pdf.setFont('helvetica','bold'); pdf.text(label+':',left,y);
    pdf.setFont('helvetica','normal'); const lines=pdf.splitTextToSize(String(value||'—'),105);
    pdf.text(lines,left+43,y); y+=Math.max(5,lines.length*4.3);
  });
  const addSection=(heading,text)=>{
    if(y>260){ pdf.addPage(); y=20; }
    y+=5; pdf.setFont('helvetica','bold'); pdf.setFontSize(11); pdf.setTextColor(163,131,27);
    pdf.text(heading,left,y); y+=6;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(10); pdf.setTextColor(30,30,30);
    const lines=pdf.splitTextToSize(String(text||'—'),right-left);
    lines.forEach(line=>{
      if(y>276){ pdf.addPage(); y=20; }
      pdf.text(line,left,y); y+=5;
    });
  };
  const sections=type.fields.map((label,index)=>[label,doc.content[documentInputKey(label,index)]||'']);
  sections.forEach(([label,value])=>addSection(label,value));
  if(doc.content.addendum) addSection('Nachtrag / Berichtigung',doc.content.addendum);
  addSection('Aktenverknüpfung',`Akte ${c?.stw||doc.recordSnapshot.caseNumber} · Prozess ${doc.processCode||'—'} · Beweismittel und Anlagen: siehe verknüpfte Aktenunterlagen.`);
  const pages=pdf.getNumberOfPages();
  for(let page=1;page<=pages;page++){
    pdf.setPage(page); pdf.setFont('helvetica','normal'); pdf.setFontSize(8); pdf.setTextColor(120,120,120);
    pdf.text(`ZFC Racing Stewards Office · ${doc.documentNumber} · ${status==='Entwurf'?'ENTWURF':status}`,left,287);
    pdf.text(`Seite ${page} / ${pages}`,right,287,{align:'right'});
  }
  const blob=pdf.output('blob');
  const generation=uid();
  const path=`${doc.caseId}/${doc.documentId}/v${doc.version}-${generation}.pdf`;
  const upload=await SUPABASE.client.storage.from('case-documents').upload(path,blob,{contentType:'application/pdf',upsert:false});
  if(upload.error) throw upload.error;
  return path;
}
async function storeCaseDocumentPdf(doc){
  const path=await generateAndStoreDocumentPdf(doc,doc.status);
  const result=await SUPABASE.client.from('zfc_case_documents')
    .update({pdf_path:path,pdf_generated_at:new Date().toISOString(),revision:doc.revision+1})
    .eq('id',doc.id).eq('revision',doc.revision).select('*').single();
  if(result.error) throw result.error;
  Object.assign(doc,documentFromRow(result.data));
  return doc;
}
async function retrieveCaseDocument(rowId){
  let doc=DB.caseDocuments.find(row=>row.id===rowId);
  if(!doc){
    const result=await SUPABASE.client.from('zfc_case_documents').select('*').eq('id',rowId).single();
    if(result.error) throw result.error;
    doc=documentFromRow(result.data); DB.caseDocuments.push(doc);
  }
  if(!doc.pdfPath) throw new Error('Für dieses Dokument wurde noch keine PDF-Datei gespeichert.');
  const result=await SUPABASE.client.storage.from('case-documents').download(doc.pdfPath);
  if(result.error) throw result.error;
  return {doc,blob:result.data};
}
async function previewCaseDocument(rowId){
  try{
    const {blob}=await retrieveCaseDocument(rowId), url=URL.createObjectURL(blob);
    const win=window.open(url,'_blank','noopener');
    if(!win){ URL.revokeObjectURL(url); throw new Error('Popup wurde blockiert. Bitte Popups für diese Seite erlauben.'); }
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(error){ showAccessNotice(`PDF-Vorschau fehlgeschlagen: ${error.message||error}`); }
}
async function downloadCaseDocument(rowId){
  try{
    const {doc,blob}=await retrieveCaseDocument(rowId), url=URL.createObjectURL(blob), link=document.createElement('a');
    link.href=url; link.download=`${doc.documentNumber}-v${doc.version}.pdf`; link.click(); URL.revokeObjectURL(url);
  }catch(error){ showAccessNotice(`PDF-Download fehlgeschlagen: ${error.message||error}`); }
}
function generateCaseBundleReport(c,docs){
  const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const left=18,right=192,bottom=274,lineHeight=4.5;
  let y=22;
  const addPageHeader=()=>{
    pdf.setFont('helvetica','bold');
    pdf.setFontSize(8);
    pdf.setTextColor(200,16,46);
    pdf.text('ZFC RACING · STEWARDS OFFICE',left,17);
    pdf.setFont('helvetica','normal');
    pdf.setTextColor(105,105,105);
    pdf.text(`GESAMTAKTE · ${c.stw||'—'}`,right,17,{align:'right'});
    pdf.setDrawColor(218,218,218);
    pdf.setLineWidth(.25);
    pdf.line(left,21,right,21);
    y=29;
  };
  const addContentPage=()=>{
    pdf.addPage();
    addPageHeader();
  };
  const ensureSpace=height=>{
    if(y+height>bottom&&y>29) addContentPage();
  };
  const writeText=(text,{size=10,bold=false,color=[35,35,35],indent=0,lineHeight=5}={})=>{
    pdf.setFont('helvetica',bold?'bold':'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
    const lines=pdf.splitTextToSize(String(text??'—'),right-left-indent);
    lines.forEach(line=>{
      ensureSpace(lineHeight);
      pdf.text(line,left+indent,y);
      y+=lineHeight;
    });
  };
  const section=title=>{
    ensureSpace(15);
    y+=2;
    pdf.setFillColor(246,246,246);
    pdf.rect(left,y-5,right-left,8,'F');
    pdf.setFillColor(200,16,46);
    pdf.rect(left,y-5,1.2,8,'F');
    pdf.setFont('helvetica','bold');
    pdf.setFontSize(10);
    pdf.setTextColor(40,40,40);
    pdf.text(title,left,y);
    y+=9;
  };
  const field=(label,value)=>{
    const labelWidth=48,valueX=left+52;
    pdf.setFont('helvetica','bold');
    pdf.setFontSize(8.5);
    const labelLines=pdf.splitTextToSize(`${label}:`,labelWidth);
    pdf.setFont('helvetica','normal');
    pdf.setFontSize(9);
    const valueLines=pdf.splitTextToSize(String(value??'—'),right-valueX);
    const rowLines=Math.max(labelLines.length,valueLines.length);
    for(let index=0;index<rowLines;index++){
      ensureSpace(lineHeight);
      if(labelLines[index]){
        pdf.setFont('helvetica','bold');
        pdf.setFontSize(8.5);
        pdf.setTextColor(75,75,75);
        pdf.text(labelLines[index],left,y);
      }
      if(valueLines[index]){
        pdf.setFont('helvetica','normal');
        pdf.setFontSize(9);
        pdf.setTextColor(35,35,35);
        pdf.text(valueLines[index],valueX,y);
      }
      y+=lineHeight;
    }
    y+=1;
  };
  pdf.setFont('helvetica','bold');
  pdf.setFontSize(21);
  pdf.setTextColor(200,16,46);
  pdf.text('ZFC RACING',left,y);
  pdf.setFont('helvetica','bold');
  pdf.setFontSize(8);
  pdf.setTextColor(105,105,105);
  pdf.text('STEWARDS OFFICE · INTERN / VERTRAULICH',right,y,{align:'right'});
  y+=10;
  pdf.setFont('helvetica','bold');
  pdf.setFontSize(19);
  pdf.setTextColor(28,28,28);
  pdf.text('GESAMTAKTE',left,y);
  y+=7;
  pdf.setFont('helvetica','normal');
  pdf.setFontSize(10);
  pdf.setTextColor(105,105,105);
  pdf.text('Vollständige Fallübersicht und Dokumentenverzeichnis',left,y);
  y+=7;
  pdf.setDrawColor(200,16,46);
  pdf.setLineWidth(.8);
  pdf.line(left,y,right,y);
  y+=9;
  pdf.setFont('helvetica','bold');
  pdf.setFontSize(16);
  pdf.setTextColor(25,25,25);
  pdf.text(`Akte ${c.stw||'—'}`,left,y);
  y+=9;
  field('Vorgangsart',c.caseType==='force'?'Force-Vorgang':'Steward-Fall');
  field('Prozess',c.processCode?`${c.processCode} · ${c.processTitle||''}`:'Steward-Akte');
  field('Liga',c.league||'ZFC Racing');
  field('Status',c.processWorkflow?.approvalStatus||c.status);
  field('Erstellt / zuletzt geändert',`${fmtDateTime(c.createdAt)} / ${fmtDateTime(c.updatedAt||c.createdAt)}`);

  section('1. Veranstaltung und Meldung');
  [['Saison',c.season],['Event / Rennen',c.event],['Session',c.sessionType],['Runde / Zeitpunkt',c.incidentLap],
    ['Kategorie',c.category],['Meldung durch',c.reportedBy],['Priorität',c.processPriority],['Zuständige Bearbeitung',c.processOwner],
    ['Frist / Zieltermin',c.processDueDate?fmtDate(c.processDueDate):'—']].forEach(([label,value])=>field(label,value));

  section('2. Beteiligte');
  [['Beschuldigtes Team',teamById(c.teamInvolved)?.name],['Betroffener Fahrer',driverName(driverById(c.driverInvolved))],
    ['Geschädigtes Team',teamById(c.teamAffected)?.name],['Geschädigter Fahrer',driverName(driverById(c.driverAffected))]]
    .forEach(([label,value])=>field(label,value));

  section('3. Sachverhalt und Beweismittel');
  field('Beschreibung',c.description);
  field('Beweismittel / Link',c.evidenceLink);
  field('Anhörung durchgeführt',c.hearingHeld?'Ja':'Nein');
  field('Untersuchungsnotizen',c.investigationNotes);
  field('Regelverstoß / Artikel',c.regulationBreach);
  field('Präzedenzfall',c.precedent);

  section('4. Entscheidung und Maßnahme');
  field('Entscheidung',c.decision);
  field('Begründung / Detail',c.decisionDetail);
  field('Strafpunkte',String(c.penaltyPoints||0));
  field('Lizenzstatus danach',c.licenseStatusAfter);
  field('Lizenzstatus-Detail',c.licenseStatusDetail);
  field('Vorsitzender Steward',c.stewardChairman);
  field('Steward 2',c.steward2);
  field('Steward 3',c.steward3);

  const extraFields=Object.entries(c.processFields||{}).filter(([key,value])=>
    !['caseType','event','summary','priority','owner','dueDate'].includes(key)&&String(value??'').trim()
  );
  if(extraFields.length){
    section('5. Zusätzliche Prozessangaben');
    extraFields.forEach(([key,value])=>field(key.replace(/([A-Z])/g,' $1').replace(/^./,letter=>letter.toUpperCase()),value));
  }

  if(c.warningDocuments?.length){
    section('6. Schriftliche Verwarnungen');
    c.warningDocuments.forEach((warning,index)=>{
      field(`Verwarnung ${index+1}`,`${warning.category||'—'} · ${warning.driverName||'—'} · ${fmtDateTime(warning.createdAt)}`);
      writeText(warning.text||'—',{size:9,indent:3,lineHeight:4.5});
    });
  }
  if(c.processWorkflow){
    section('Prüf- und Freigabeverlauf');
    field('Aktuelle Prüfstufe',c.processWorkflow.ownerTier?`Tier ${c.processWorkflow.ownerTier}`:'Abgeschlossen');
    field('Freigabestatus',c.processWorkflow.approvalStatus);
    field('Nächster Schritt',c.processWorkflow.nextAction);
    field('Dokumentiertes Ergebnis',c.processWorkflow.decision);
    (c.processWorkflow.history||[]).forEach(event=>{
      writeText(`${fmtDateTime(event.ts)} · ${event.actionLabel||event.action||'Aktion'} · ${event.actorName||'—'} (Tier ${event.actorTier||'—'})`,{size:9,bold:true,lineHeight:4.5});
      writeText(event.reason||'—',{size:9,indent:3,lineHeight:4.5});
    });
  }

  section('Aktenhistorie');
  (c.history||[]).forEach(event=>{
    writeText(`${fmtDateTime(event.ts)} · ${event.text||'Änderung'}`,{size:9,lineHeight:4.5});
  });
  section('Dokumentenverzeichnis');
  if(!docs.length) writeText('In dieser Akte sind noch keine Einzel-Dokumente angelegt.',{size:9});
  docs.forEach((doc,index)=>{
    writeText(`ANLAGE ${String(index+1).padStart(2,'0')} · ${doc.title||documentTypeTitle(doc.documentType)} · ${doc.documentNumber} · Version ${doc.version} · ${doc.status}`,{size:9,bold:true,lineHeight:4.5});
  });
  const pageCount=pdf.getNumberOfPages();
  for(let page=1;page<=pageCount;page++){
    pdf.setPage(page);
    pdf.setDrawColor(218,218,218);
    pdf.setLineWidth(.25);
    pdf.line(left,281,right,281);
    pdf.setFont('helvetica','normal');
    pdf.setFontSize(8);
    pdf.setTextColor(120,120,120);
    pdf.text(`ZFC Racing Stewards Office · Akte ${c.stw||'—'} · ${fmtDateTime(Date.now())}`,left,286);
    pdf.text(`Bericht · Seite ${page} / ${pageCount}`,right,287,{align:'right'});
  }
  return pdf.output('arraybuffer');
}
async function downloadCaseBundle(caseId){
  const c=DB.cases.find(item=>item.id===caseId);
  if(!c) return;
  if(!caseBundleAllowed(c)){ showAccessNotice('Die Gesamtakte kann erst nach dokumentierter Freigabe erstellt werden.'); return; }
  if(!SUPABASE.client){ showAccessNotice('Das Akten-PDF benötigt eine sichere Verbindung zum gespeicherten Dokumentbestand.'); return; }
  if(!window.PDFLib?.PDFDocument||!window.jspdf?.jsPDF){ showAccessNotice('PDF-Erstellung oder PDF-Zusammenführung ist nicht verfügbar. Bitte Seite neu laden.'); return; }
  try{
    await loadCaseDocuments(caseId,true);
    if(CASE_DOCUMENTS.errorByCase.has(caseId)) throw new Error(CASE_DOCUMENTS.errorByCase.get(caseId));
    const docs=documentRowsForCase(caseId);
    for(const doc of docs){
      if(!doc.pdfPath) await storeCaseDocumentPdf(doc);
    }
    const {PDFDocument,StandardFonts,rgb}=window.PDFLib;
    const bundle=await PDFDocument.create(),font=await bundle.embedFont(StandardFonts.Helvetica),bold=await bundle.embedFont(StandardFonts.HelveticaBold);
    const pageSize=[595.28,841.89],margin=52;
    let page,y;
    const report=generateCaseBundleReport(c,docs);
    const reportPdf=await PDFDocument.load(report);
    const reportPages=await bundle.copyPages(reportPdf,reportPdf.getPageIndices());
    reportPages.forEach(reportPage=>bundle.addPage(reportPage));
    const drawWrapped=(target,text,{x,y:top,size,font:face,color,maxWidth})=>{
      const words=String(text??'—').split(/\s+/),lines=[];
      let line='';
      words.forEach(word=>{
        let remaining=word;
        while(remaining&&face.widthOfTextAtSize(`${line?`${line} `:''}${remaining}`,size)>maxWidth){
          if(line){lines.push(line);line='';continue;}
          let split=remaining.length;
          while(split>1&&face.widthOfTextAtSize(remaining.slice(0,split),size)>maxWidth) split--;
          lines.push(remaining.slice(0,split));
          remaining=remaining.slice(split);
        }
        if(remaining) line=line?`${line} ${remaining}`:remaining;
      });
      if(line) lines.push(line);
      lines.forEach((item,index)=>target.drawText(item,{x,y:top-index*(size+5),size,font:face,color}));
      return lines.length;
    };
    for(const [index,doc] of docs.entries()){
      const {blob}=await retrieveCaseDocument(doc.id);
      const imported=await PDFDocument.load(await blob.arrayBuffer());
      const copied=await bundle.copyPages(imported,imported.getPageIndices());
      page=bundle.addPage(pageSize);
      y=pageSize[1]-margin;
      page.drawRectangle({x:0,y:pageSize[1]-13,width:pageSize[0],height:13,color:rgb(.78,.06,.18)});
      page.drawText('ZFC RACING  /  STEWARDS OFFICE',{x:margin,y:pageSize[1]-43,size:9,font: bold,color:rgb(.78,.06,.18)});
      page.drawText(`GESAMTAKTE  ·  ${c.stw||'—'}`,{x:margin,y:pageSize[1]-61,size:9,font,color:rgb(.38,.38,.38)});
      page.drawLine({start:{x:margin,y:pageSize[1]-73},end:{x:pageSize[0]-margin,y:pageSize[1]-73},thickness:1,color:rgb(.82,.82,.82)});
      page.drawText(`ANLAGE ${String(index+1).padStart(2,'0')} / ${String(docs.length).padStart(2,'0')}`,{x:margin,y:pageSize[1]-116,size:10,font:bold,color:rgb(.78,.06,.18)});
      const titleLines=drawWrapped(page,doc.title||documentTypeTitle(doc.documentType),{
        x:margin,y:pageSize[1]-151,size:20,font:bold,color:rgb(.12,.12,.12),maxWidth:pageSize[0]-margin*2
      });
      let fieldY=pageSize[1]-151-titleLines*25-24;
      const attachmentFields=[
        ['Dokumentnummer',doc.documentNumber],
        ['Dokumentart',documentTypeTitle(doc.documentType)],
        ['Version',`v${doc.version}`],
        ['Status',doc.status],
        ['Erstellt von',doc.createdByName||'—'],
        ['Letzte Änderung',fmtDateTime(doc.updatedAt||doc.createdAt)],
        ['Umfang',`${copied.length} ${copied.length===1?'Seite':'Seiten'} im Originaldokument`]
      ];
      attachmentFields.forEach(([label,value])=>{
        page.drawText(label.toUpperCase(),{x:margin,y:fieldY,size:8,font:bold,color:rgb(.42,.42,.42)});
        const valueLines=drawWrapped(page,value,{x:margin,y:fieldY-13,size:10,font,color:rgb(.12,.12,.12),maxWidth:pageSize[0]-margin*2});
        fieldY-=Math.max(27,13+valueLines*15+12);
      });
      page.drawLine({start:{x:margin,y:margin-10},end:{x:pageSize[0]-margin,y:margin-10},thickness:.6,color:rgb(.82,.82,.82)});
      page.drawText(`Akte ${c.stw||'—'}  ·  Anlage ${index+1} von ${docs.length}  ·  Originaldokument folgt`,{x:margin,y:margin-27,size:8,font,color:rgb(.42,.42,.42)});
      copied.forEach(importedPage=>bundle.addPage(importedPage));
    }
    const output=await bundle.save(),blob=new Blob([output],{type:'application/pdf'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`${c.stw}-aktenbestand.pdf`;link.click();URL.revokeObjectURL(url);
  }catch(error){ showAccessNotice(`Akten-PDF konnte nicht vollständig erstellt werden: ${error.message||error}`); }
}
async function downloadCaseZip(caseId){
  const c=DB.cases.find(item=>item.id===caseId), docs=completedDocumentsForCase(caseId);
  if(!c||!docs.length){ showAccessNotice('Es liegen keine abgeschlossenen PDFs für das Aktenpaket vor.'); return; }
  if(!window.JSZip){ showAccessNotice('ZIP-Export ist nicht verfügbar.'); return; }
  try{
    const zip=new window.JSZip(), folder=zip.folder(c.stw||caseId);
    for(const doc of docs){
      const {blob}=await retrieveCaseDocument(doc.id);
      folder.file(`${doc.documentNumber}-v${doc.version}.pdf`,blob);
    }
    folder.file('ANLAGENVERZEICHNIS.txt',`Aktennummer: ${c.stw}\nProzess: ${c.processCode||'—'}\nDokumente: ${docs.length}\nBeweis-/Originalanlagenverweis: ${c.evidenceLink||'Keine verknüpft'}\nOriginalanlagen werden nicht konvertiert und sind derzeit nur über den verknüpften Beweisbereich erreichbar.`);
    const blob=await zip.generateAsync({type:'blob'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`${c.stw}-aktenpaket.zip`;link.click();URL.revokeObjectURL(url);
  }catch(error){ showAccessNotice(`ZIP-Export fehlgeschlagen: ${error.message||error}`); }
}
function caseDocumentSuggestions(c){
  const history=(c.history||[]).map(item=>String(item.text||'')).join(' ').toLowerCase();
  const activities=DB.caseActivityLog.filter(item=>item.caseId===c.id).map(item=>String(item.action||'')).join(' ').toLowerCase();
  const evidenceChanged=Boolean(c.evidenceLink)||/beweis.*(hochgeladen|hinzugefügt|neu)/i.test(`${history} ${activities}`);
  const workflow=c.processWorkflow||{}, suggestions=[];
  const add=(pattern,labels)=>{
    if(pattern.test(`${history} ${activities}`)) labels.forEach(label=>suggestions.push(label));
  };
  add(/gespräch.*(erfasst|geführt|protokoll)/i,['Gesprächsvermerk']);
  add(/anhörung.*(angeordnet|versandt|angefordert)/i,['Anhörungsschreiben','Frist- und Zustellvermerk']);
  add(/stellungnahme.*(eingegangen|erhalten)/i,['Stellungnahme']);
  if(evidenceChanged) suggestions.push('Beweismittelverzeichnis','Beweismittelprüfbericht');
  if(workflow.history?.some(item=>item.action==='escalate_t3')) suggestions.push('07b-Eskalierungsbericht','Übernahmevermerk');
  if(c.processCode==='D9'||(c.activeProcessCodes||[]).includes('D9')||/d9.{0,30}(beantragt|erweiterung)/i.test(`${history} ${activities}`)){
    suggestions.push('D9-Erweiterungsantrag','Freigegebener D9-Beschluss','Untersuchungsplan');
  }
  if(workflow.history?.some(item=>item.action==='send_ceo')) suggestions.push('CEO-Entscheidungsvorlage');
  if(workflow.approvalStatus==='Freigegeben'&&workflow.implementationStatus!=='Umgesetzt') suggestions.push('Umsetzungsauftrag');
  if(/öffentlich.*(veröffentlichung|freigabe)|veröffentlichung.*(beantragt|freigegeben)/i.test(`${history} ${activities}`)){
    suggestions.push('Öffentliche Entscheidungsfassung');
  }
  if(/abschluss.*beantragt/i.test(`${history} ${activities}`)) suggestions.push('Abschlussbericht und Vollständigkeitsprüfung');
  const pending=[...new Set(suggestions)].filter(title=>!currentDocumentVersions(documentRowsForCase(c.id)).some(row=>documentTypeTitle(row.documentType)===title&&documentIsComplete(row)));
  if(!pending.length) return '';
  return `<div class="case-document-suggestions"><h3>Offene Dokumentaufgaben aus Aktenereignissen</h3><ul>${pending.map(title=>`<li><span>${esc(title)} · noch nicht dokumentiert</span><button class="btn small" onclick="startSuggestedDocument('${esc(c.id)}','${esc(title)}')">Vorgang anlegen</button></li>`).join('')}</ul><p>Es werden keine Unterlagen über nicht erfolgte Handlungen erzeugt.</p></div>`;
}
async function startSuggestedDocument(caseId,title){
  const type=ALL_DOCUMENT_TYPES.find(item=>item.title===title);
  if(!type){ showAccessNotice(`Dokumentart „${title}“ fehlt im Katalog.`); return; }
  await startCaseDocumentWithType(caseId,type);
}
async function linkDocumentProcess(caseId,processCode){
  if(!processCode) return;
  if(currentTier()<2){ showAccessNotice('Die Vorgangsverwaltung ist ausschließlich für Tier 2 und Tier 3 verfügbar.'); return; }
  go('case-processes',caseId);
}
async function saveDocumentClosureRoute(caseId){
  const c=DB.cases.find(item=>item.id===caseId);
  const route=document.getElementById('documentClosureRoute')?.value||'regular';
  const reason=document.getElementById('earlyClosureReason')?.value.trim()||'';
  if(!c) return;
  if(route==='early'&&!reason){
    showAccessNotice('Ein früher Abschlussweg muss begründet werden; es dürfen keine nicht erfolgten Schritte dokumentiert werden.');
    return;
  }
  if(route==='early'&&currentTier()<2){
    showAccessNotice('Ein früher Einstellungs-, Ablehnungs- oder Zusammenführungsweg muss durch Tier 2 oder höher bestätigt werden.');
    return;
  }
  c.documentClosureRoute=route==='early'?'early':'regular';
  c.documentClosureReason=route==='early'?reason:'';
  c.history=c.history||[];
  c.history.push({ts:Date.now(),text:route==='early'?`Früher Abschlussweg ausgewählt: ${reason}`:'Regulärer Abschlussweg ausgewählt.',actorId:AUTH.profile?.id||AUTH.session?.user?.id||'',actorTier:currentTier()});
  await persist.cases();
  render();
}

function caseCanAddWarning(c){
  if(!c||c.archiveWorkflow?.status==='archived'||c.status==='Archiviert') return false;
  const submission=caseSubmissionFor(c.id);
  if(submission?.status==='signed') return false;
  if(submission&&currentTier()<3&&submission.status!=='approved'){
    const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
    const assignedForCorrection=['returned','forwarded'].includes(submission.status)&&submission.assigned_to===actorId;
    if(!assignedForCorrection) return false;
  }
  return true;
}
function warningTemplate(caseId, categoryIndex){
  const c=DB.cases.find(item=>item.id===caseId), driver=driverById(c?.driverInvolved), team=teamById(c?.teamInvolved);
  const category=WARNING_CATEGORIES[categoryIndex]||WARNING_CATEGORIES[0];
  const text=WARNING_TEXTS[categoryIndex]||WARNING_TEXTS[0];
  const session=[c?.sessionType,c?.incidentLap].filter(Boolean).join(' · ');
  return `Schriftliche Verwarnung für ${driver?driverName(driver):'[Fahrername]'} (${team?.name||'[Team]'}).\n\nAnlass: ${c?.event||'[Event]'}${session?` · ${session}`:''}\nAktenzeichen: ${c?.stw||'[Aktennummer]'}\n\nKategorie: ${category}\n\n${text}\n\nDie Maßnahme wird in der Steward-Akte dokumentiert.`;
}
function pageWarningForm(caseId){
  const c=DB.cases.find(item=>item.id===caseId); if(!c) return '<div class="empty"><b>Akte nicht gefunden</b></div>';
  if(!caseCanAddWarning(c)) return '<div class="empty"><b>Diese Akte ist im Prüfablauf gesperrt, unterschrieben oder endgültig archiviert und kann nicht mehr geändert werden.</b></div>';
  const driver=driverById(c.driverInvolved), team=teamById(c.teamInvolved);
  return `<div class="pagehead"><div><div class="eyebrow">${esc(c.stw)} · Schriftliche Maßnahme</div><h1>Verwarnung setzen</h1></div><div class="actions"><button class="btn" onclick="go('caseform','${c.id}')">← Zur Akte</button></div></div><div class="panel"><h2>Schriftliche <b>Verwarnung</b></h2><p style="color:var(--grey);margin-top:-4px;">Alle Tier-Stufen können eine Verwarnung in dieser Akte dokumentieren. Wähle eine Kategorie; der individuell formulierte Text lässt sich vor dem Speichern anpassen.</p><div class="grid cols-3"><div class="field"><label>Betroffener Fahrer</label><input id="w_driver" type="text" value="${esc(driverName(driver)==='—'?'':driverName(driver))}" placeholder="Fahrername"></div><div class="field"><label>Team</label><input id="w_team" type="text" value="${esc(team?.name||'')}" placeholder="Team"></div><div class="field"><label>Datum</label><input id="w_date" type="date" value="${today()}"></div></div><div class="field"><label>Kategorie</label><select id="w_category" onchange="updateWarningTemplate('${c.id}')">${WARNING_CATEGORIES.map((item,index)=>`<option value="${index}">${String(index+1).padStart(2,'0')} · ${esc(item)}</option>`).join('')}</select></div><div class="field"><label>Verwarnungstext</label><textarea id="w_text" style="min-height:260px;">${esc(warningTemplate(c.id,0))}</textarea></div><div class="grid cols-2"><div class="field"><label>Vorsitzender Steward</label><input id="w_steward" type="text" placeholder="Name des Stewards"></div><div class="field"><label>Zusätzliche Notiz (optional)</label><input id="w_note" type="text" placeholder="z. B. Hinweis im Fahrerbriefing"></div></div><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px;"><button class="btn gold" onclick="createWarningPdf('${c.id}')">PDF erstellen</button><button class="btn primary" onclick="saveWarning('${c.id}')">Verwarnung in Akte speichern</button></div></div>`;
}
function updateWarningTemplate(caseId){ const category=parseInt(document.getElementById('w_category')?.value||0,10); const text=document.getElementById('w_text'); if(text) text.value=warningTemplate(caseId,category); }
function warningFromForm(caseId){ const category=parseInt(document.getElementById('w_category')?.value||0,10); return {id:uid(),category:WARNING_CATEGORIES[category]||WARNING_CATEGORIES[0],driverName:document.getElementById('w_driver')?.value.trim()||'',teamName:document.getElementById('w_team')?.value.trim()||'',createdAt:document.getElementById('w_date')?.value||today(),text:document.getElementById('w_text')?.value.trim()||'',steward:document.getElementById('w_steward')?.value.trim()||'',note:document.getElementById('w_note')?.value.trim()||'',caseId}; }
function warningDocumentHtml(c,warning){ return `<div class="doc"><div class="doc-head"><div><div class="t1">ZFC <span>RACING</span></div><div class="t2">Schriftliche Verwarnung · Steward Office</div></div><div class="stw">${esc(c.stw)}</div></div><p style="font-size:12px;color:#666;">${esc(c.event||'—')} · ${esc(c.sessionType||'—')} · ${esc(warning.createdAt||today())}</p><h3>Schriftliche Verwarnung</h3><table><tr><td class="k">Fahrer</td><td>${esc(warning.driverName||'—')}</td></tr><tr><td class="k">Team</td><td>${esc(warning.teamName||'—')}</td></tr><tr><td class="k">Kategorie</td><td>${esc(warning.category)}</td></tr><tr><td class="k">Aktennummer</td><td>${esc(c.stw)}</td></tr></table><p>${nl2br(warning.text)||'—'}</p>${warning.note?`<h3>Zusätzliche Notiz</h3><p>${nl2br(warning.note)}</p>`:''}<div class="sig"><div class="sigbox"><div class="sigline">${esc(warning.steward)||'—'}<br>Vorsitzender Steward</div></div><div class="sigbox"><div class="sigline">${esc(warning.driverName)||'—'}<br>Fahrer</div></div></div><div class="foot">ZFC RACING STEWARD-SYSTEM // Erstellt am ${fmtDateTime(Date.now())}</div></div>`; }
function createWarningPdf(caseId){ const c=DB.cases.find(item=>item.id===caseId); if(c) printDoc(warningDocumentHtml(c,warningFromForm(caseId))); }
async function saveWarning(caseId){
  if(currentTier()<1){ showAccessNotice('Zum Setzen einer Verwarnung ist ein gültiges Tier-Profil erforderlich.'); return; }
  const c=DB.cases.find(item=>item.id===caseId);
  if(!c) return;
  const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  if(!actorId){
    showAccessNotice('Zum Speichern einer Verwarnung ist eine gültige Anmeldung erforderlich.');
    return;
  }
  if(!caseCanAddWarning(c)){
    showAccessNotice('Diese Akte ist im Prüfablauf gesperrt, unterschrieben oder endgültig archiviert.');
    return;
  }
  const warning=warningFromForm(caseId);
  if(!warning.driverName||!warning.text){ alert('Bitte Fahrer und Verwarnungstext ausfüllen.'); return; }
  const previousCase=cloneState(c);
  const previousActivityLog=cloneState(DB.caseActivityLog);
  warning.createdById=actorId;
  warning.createdByTier=currentTier();
  c.warningDocuments=Array.isArray(c.warningDocuments)?c.warningDocuments:[];
  c.warningDocuments.push(warning);
  c.updatedAt=Date.now();
  c.history=c.history||[];
  c.history.push({ts:Date.now(),text:`Schriftliche Verwarnung abgelegt: ${warning.category}`,actorId,actorTier:currentTier()});
  try{
    addCaseActivity(c,`Schriftliche Verwarnung abgelegt: ${warning.category}`,false);
    await persist.cases();
    if(SUPABASE.client&&SUPABASE.lastSyncError) throw SUPABASE.lastSyncError;
  }catch(error){
    const index=DB.cases.findIndex(item=>item.id===caseId);
    if(index>=0) DB.cases[index]=previousCase;
    DB.caseActivityLog=previousActivityLog;
    saveKey(KEYS.cases,DB.cases);
    saveKey(KEYS.caseActivityLog,DB.caseActivityLog);
    console.error('Warning save failed',error);
    showAccessNotice(`Verwarnung konnte nicht gespeichert werden. ${error?.message||'Bitte Verbindung und Workflow-Berechtigung prüfen.'}`);
    return;
  }
  go('caseform',caseId);
}
function printWarning(caseId,index){ const c=DB.cases.find(item=>item.id===caseId), warning=c?.warningDocuments?.[index]; if(c&&warning) printDoc(warningDocumentHtml(c,warning)); }

function onCaseTeamChange(which){
  const teamSel = document.getElementById(which==='involved'?'f_teamInvolved':'f_teamAffected');
  const driverSel = document.getElementById(which==='involved'?'f_driverInvolved':'f_driverAffected');
  driverSel.innerHTML = driverOptionsForTeam(teamSel.value, '');
}

async function saveCase(id, closeAfter){
  const v = (i)=> document.getElementById(i)?.value??'';
  const now = Date.now();
  let c = id? DB.cases.find(x=>x.id===id) : null;
  const isNew = !c;
  const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const submission=isNew?null:caseSubmissionFor(c.id);
  if(submission?.status==='signed'){
    showAccessNotice('Diese Akte wurde durch einen Tier-3-Manager unterschrieben und ist finalisiert.');
    return;
  }
  if(submission&&currentTier()<3&&submission.status!=='approved'){
    const assignedForCorrection=['returned','forwarded'].includes(submission.status)&&submission.assigned_to===actorId;
    if(!assignedForCorrection){
      showAccessNotice('Diese Akte wird gerade geprüft oder ist einer anderen Person zugewiesen. Änderungen sind erst nach Rückgabe oder Weiterleitung möglich.');
      return;
    }
  }
  if(c?.processCode&&currentTier()<3){
    const workflow=c.processWorkflow||{};
    const allowedOwner=Number(workflow.ownerTier)===currentTier();
    const returned=workflow.approvalStatus==='Zur Ergänzung zurückgegeben';
    if(!allowedOwner||(workflow.createdById===actorId&&!returned&&workflow.approvalStatus!=='Noch nicht vorgelegt')||['Freigegeben','Abgelehnt'].includes(workflow.approvalStatus)){
      showAccessNotice('Diese Prozessakte ist an eine andere Bearbeitungsstufe übergeben oder bereits freigegeben. Bitte nutze den dokumentierten Übergabe- oder Ergänzungsschritt.');
      return;
    }
  }
  const previousCase=c?cloneState(c):null;
  const previousActivityLog=cloneState(DB.caseActivityLog);
  if(isNew){
    if(!v('f_event').trim() || !v('f_description').trim()){
      alert('Bitte Event und eine Fallbeschreibung eintragen, bevor die Akte angelegt wird.');
      return;
    }
    const season = v('f_season');
    c = { id: uid(), stw: nextStw(), createdAt: now, history: [], createdById:AUTH.profile?.id||AUTH.session?.user?.id||'', createdByTier:currentTier() };
    DB.cases.push(c);
  }
  const prevStatus = c.status, prevDecision = c.decision;
  if(!isNew&&v('f_status')==='Archiviert'){
    showAccessNotice('Zum Schließen zuerst „Akte schliessen & zum Archiv einsenden“ verwenden. Die endgültige Archivierung erfolgt durch Tier 3.');
    return;
  }
  const canEditLegacyDecision=currentTier()>=2&&!c.processCode;
  const requestedDecision=canEditLegacyDecision?v('f_decision'):c.decision;
  const requestedLicenseStatus=canEditLegacyDecision?v('f_licenseStatusAfter'):c.licenseStatusAfter;
  if(!isNew&&canEditLegacyDecision&&requestedDecision!==prevDecision&&c.createdById===actorId&&currentTier()<3){
    showAccessNotice('Die eigene Fallaufnahme darf nicht selbst unabhängig entschieden werden. Bitte eine andere berechtigte Person prüfen lassen.');
    return;
  }
  if(!c.processCode&&((requestedDecision==='Rennsperre'&&currentTier()<3)||(requestedLicenseStatus==='Entzogen'&&!isCeoProfile()&&currentTier()<3))){
    showAccessNotice(requestedLicenseStatus==='Entzogen'?'Ein dauerhafter Lizenzentzug benötigt eine CEO-Freigabe. Bitte den Vorgang an Tier 3 und anschließend an den CEO übergeben.':'Eine Rennsperre muss durch Tier 3 unabhängig geprüft werden.');
    return;
  }
  Object.assign(c, {
    season: v('f_season'), status: isNew ? 'Neu' : c.processCode||currentTier()<2 ? c.status : v('f_status'), event: v('f_event'), sessionType: v('f_sessionType'),
    incidentLap: v('f_incidentLap'), category: v('f_category'), reportedBy: v('f_reportedBy'),
    teamInvolved: v('f_teamInvolved'), driverInvolved: v('f_driverInvolved'),
    teamAffected: v('f_teamAffected'), driverAffected: v('f_driverAffected'),
    description: v('f_description'), evidenceLink: v('f_evidenceLink'),
    hearingHeld: document.getElementById('f_hearingHeld').checked,
    investigationNotes: v('f_investigationNotes'), regulationBreach: v('f_regulationBreach'),
    precedent: v('f_precedent'), decision: isNew ? DECISIONS[0] : canEditLegacyDecision ? v('f_decision') : c.decision,
    penaltyPoints: isNew ? 0 : canEditLegacyDecision ? parseInt(v('f_penaltyPoints'))||0 : c.penaltyPoints, decisionDetail: isNew ? '' : canEditLegacyDecision ? v('f_decisionDetail') : c.decisionDetail,
    licenseStatusAfter: isNew ? LICENSE_AFTER[0] : canEditLegacyDecision ? v('f_licenseStatusAfter') : c.licenseStatusAfter, licenseStatusDetail: isNew ? '' : canEditLegacyDecision ? v('f_licenseStatusDetail') : c.licenseStatusDetail,
    stewardChairman: isNew ? '' : canEditLegacyDecision ? v('f_stewardChairman') : c.stewardChairman, steward2: isNew ? '' : canEditLegacyDecision ? v('f_steward2') : c.steward2, steward3: isNew ? '' : canEditLegacyDecision ? v('f_steward3') : c.steward3,
    updatedAt: now,
  });
  const actorTier=currentTier();
  if(isNew) c.history.push({ts:now,text:'Akte '+c.stw+' eröffnet.',actorId,actorTier});
  else{
    const changes=[];
    if(prevStatus!==c.status) changes.push(`Status geändert: ${prevStatus} → ${c.status}`);
    if(prevDecision!==c.decision) changes.push(`Entscheidung aktualisiert: ${c.decision}`);
    c.history.push({ts:now,text:changes.join(' · ')||'Akte bearbeitet.',actorId,actorTier});
  }
  addCaseActivity(c, isNew ? 'Akte angelegt.' : (prevStatus!==c.status ? `Status geändert: ${prevStatus} → ${c.status}` : prevDecision!==c.decision ? `Entscheidung aktualisiert: ${c.decision}` : 'Akte bearbeitet.'),false);
  showSavingToast(isNew?'Neue Akte wird gespeichert …':'Änderungen werden gespeichert …');
  try{
    await persist.cases();
    if(SUPABASE.client&&SUPABASE.lastSyncError) throw SUPABASE.lastSyncError;
  }catch(error){
    if(isNew) DB.cases=DB.cases.filter(item=>item.id!==c.id);
    else {
      const index=DB.cases.findIndex(item=>item.id===c.id);
      if(index>=0) DB.cases[index]=previousCase;
    }
    DB.caseActivityLog=previousActivityLog;
    saveKey(KEYS.cases,DB.cases);
    saveKey(KEYS.caseActivityLog,DB.caseActivityLog);
    hideSaveToast();
    console.error('Case save failed',error);
    showAccessNotice(`Akte konnte nicht gespeichert werden. ${error?.message||'Bitte Verbindung und Berechtigungen prüfen.'}`);
    return;
  }
  showSaveToast(isNew?'Akte angelegt und gespeichert.':'Akte gespeichert.');
  if(closeAfter) go('cases'); else go('caseform', c.id);
  return c.id;
}

async function listCaseDocumentFiles(folder){
  const paths=[];
  const limit=100;
  let offset=0;
  while(true){
    const result=await SUPABASE.client.storage.from('case-documents').list(folder,{limit,offset});
    if(result.error) throw result.error;
    const entries=result.data||[];
    for(const entry of entries){
      const path=`${folder}/${entry.name}`;
      if(entry.id) paths.push(path);
      else paths.push(...await listCaseDocumentFiles(path));
    }
    if(entries.length<limit) break;
    offset+=limit;
  }
  return paths;
}
async function removeCaseDocumentFiles(caseId,documentId=''){
  const folder=documentId?`${caseId}/${documentId}`:caseId;
  const paths=await listCaseDocumentFiles(folder);
  for(let index=0;index<paths.length;index+=100){
    const result=await SUPABASE.client.storage.from('case-documents').remove(paths.slice(index,index+100));
    if(result.error) throw result.error;
  }
}
async function deleteCaseDocument(caseId,documentId){
  if(currentTier()<3){ showAccessNotice('Das endgültige Löschen von Dokumenten ist Tier 3 vorbehalten.'); return; }
  const doc=DB.caseDocuments.find(item=>item.caseId===caseId&&item.documentId===documentId);
  if(!doc||!SUPABASE.client){ showAccessNotice('Dokument oder sichere Supabase-Verbindung nicht verfügbar.'); return; }
  if(!confirm(`„${doc.title||documentTypeTitle(doc.documentType)}“ mit sämtlichen Versionen, PDFs und Prüfverläufen endgültig löschen?`)) return;
  if(CASE_DOCUMENTS.saving){ showAccessNotice('Bitte warte, bis der laufende Dokumententwurf gespeichert wurde.'); return; }
  clearTimeout(scheduleDocumentAutosave.timer);
  try{
    const rowIds=new Set(DB.caseDocuments.filter(item=>item.caseId===caseId&&item.documentId===documentId).map(item=>item.id));
    await removeCaseDocumentFiles(caseId,documentId);
    const result=await SUPABASE.client.rpc('zfc_delete_case_documents',{p_case_id:null,p_document_id:documentId});
    if(result.error) throw result.error;
    DB.caseDocuments=DB.caseDocuments.filter(item=>!rowIds.has(item.id));
    DB.caseDocumentEvents=DB.caseDocumentEvents.filter(event=>!rowIds.has(event.documentRowId));
    showAccessNotice('Dokument, alle Versionen, PDFs und Prüfverläufe wurden endgültig gelöscht.');
    go('caseform',caseId);
  }catch(error){
    showAccessNotice(`Dokument konnte nicht vollständig gelöscht werden: ${error.message||error}`);
    console.error('Case document deletion failed',error);
  }
}
async function deleteCase(id){
  if(currentTier()<3){ showAccessNotice('Das endgültige Löschen von Akten und Vorgängen ist Tier 3 vorbehalten.'); return; }
  const c=DB.cases.find(item=>item.id===id);
  if(!c) return;
  if(c.archiveWorkflow?.status==='submitted'){ showAccessNotice('Eingereichte Akten müssen zuerst von einem Tier-3-Manager unterschrieben und endgültig archiviert werden.'); return; }
  if(!confirm(`Akte ${c.stw||id}${c.processCode?` · Vorgang ${c.processCode}`:''} endgültig löschen? Zugehörige Dokumente, PDFs und Dokumentverläufe werden ebenfalls unwiderruflich entfernt.`)) return;
  if(!SUPABASE.client){ showAccessNotice('Endgültiges Löschen ist ohne sichere Supabase-Verbindung nicht möglich.'); return; }
  try{
    await removeCaseDocumentFiles(id);
    const result=await SUPABASE.client.rpc('zfc_delete_case',{p_case_id:id});
    if(result.error) throw result.error;
    CASE_DOCUMENTS.loaded.delete(id);
    CASE_DOCUMENTS.errorByCase.delete(id);
    if(!result.data||!Array.isArray(result.data.cases)) throw new Error('Supabase hat keinen aktualisierten Aktenbestand zurückgegeben.');
    applyRemoteState(result.data);
    SUPABASE.baseState=cloneState(result.data);
    showSaveToast('Akte und zugehörige Dokumente wurden endgültig gelöscht.');
    go('cases');
  }catch(error){
    showAccessNotice(`Akte/Vorgang konnte nicht vollständig gelöscht werden: ${error.message||error}`);
    console.error('Case deletion failed',error);
  }
}

function addCaseActivity(c, action, sync=true){
  if(!c?.stw || !action) return;
  DB.caseActivityLog.unshift({id:uid(),caseId:c.id,stw:c.stw,action,category:c.category||'Sonstiger Vorfall',ts:Date.now()});
  if(sync) persist.caseActivityLog();
  else saveKey(KEYS.caseActivityLog,DB.caseActivityLog);
}
function categoryColor(category){
  const colors=['#e05b63','#e8a23a','#59b7d4','#8e7bd8','#db6e9e','#62b889','#d7c05e','#d27d4d'];
  return colors[Math.max(0,CATEGORIES.indexOf(category))%colors.length];
}

/* ============================= CASE LIST ============================= */
function pageCaseList(){
  return `
  <div class="pagehead">
    <div><div class="eyebrow">Übersicht</div><h1>Alle Akten</h1><p>Zur Archivierung eingereichte und archivierte Akten findest du im Archiv.</p></div>
    <div class="actions">${currentTier()>=2?'<button class="btn" onclick="go(\'process-catalog\')">Vorgang anlegen</button>':''}<button class="btn primary" onclick="go('caseform')">+ Neue Akte</button></div>
  </div>
  <div class="panel">
    <div class="searchbar">
      <input id="cf_q" type="text" placeholder="Suche: Event, Beschreibung, STW-Nr. …" oninput="renderCaseTable()">
      <select id="cf_status" onchange="renderCaseTable()"><option value="">Alle Status</option>${selectOptions([...CASE_STATUS,...PROCESS_APPROVAL_STATUSES],'')}</select>
      <select id="cf_team" onchange="renderCaseTable()"><option value="">Alle Teams</option>${teamOptions('',false)}</select>
      <select id="cf_cat" onchange="renderCaseTable()"><option value="">Alle Kategorien</option>${selectOptions([...CATEGORIES,...PROCESS_CATALOG.map(category=>category.name)],'')}</select>
    </div>
    <div id="caseTableWrap"></div>
  </div>
  `;
}

function pageCaseProcessManagement(caseId){
  const c=DB.cases.find(item=>item.id===caseId);
  if(currentTier()<1) return `<div class="panel"><h2>Zugriff nicht freigegeben</h2><p>Bitte melde dich an, um Aktenvorgänge zu verwalten.</p><button class="btn" onclick="go('cases')">Zur Aktenübersicht</button></div>`;
  if(!c) return `<div class="panel"><h2>Akte nicht gefunden</h2><button class="btn" onclick="go('cases')">Zur Aktenübersicht</button></div>`;
  const active=documentCaseProcessCodes(c);
  const legacyRequests=Array.isArray(c.processLinkRequests)?c.processLinkRequests:[];
  const requests=DB.caseProcessRequests.filter(item=>item.case_id===c.id);
  const pendingCodes=[...requests.filter(item=>item.status==='Tier-3-Prüfung ausstehend').map(item=>item.process_code),...legacyRequests.filter(item=>item.status==='Tier-3-Prüfung ausstehend').map(item=>item.processCode)];
  const available=processCatalogCategories().flatMap(category=>category.processes)
    .filter(process=>!active.includes(process.code)&&!pendingCodes.includes(process.code));
  const activeRows=active.map(code=>{
    const process=findProcess(code);
    return `<article class="case-process-item"><span class="process-catalog-code">${esc(code)}</span><div><strong>${esc(process?.title||code)}</strong><small>Aktiv in dieser Akte</small></div><span class="tag decided">Aktiv</span></article>`;
  }).join('')||'<div class="empty">Noch keine zusätzlichen Vorgänge mit dieser Akte verknüpft.</div>';
  const requestRows=[...requests.map(request=>({
    id:request.id,processCode:request.process_code,processTitle:request.process_title,reason:request.reason,
    status:request.status,requestedByName:request.requested_by_name,requestedTier:request.requested_tier,
    createdAt:request.created_at,reviewReason:request.review_note,databaseRequest:true
  })),...legacyRequests].sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0)).map(request=>{
    const process=findProcess(request.processCode);
    const pending=request.status==='Tier-3-Prüfung ausstehend';
    const actions=currentTier()>=3&&pending?`<div class="actions"><button class="btn small primary" onclick="${request.databaseRequest?'reviewManagedCaseProcessRequest':'reviewCaseProcessLink'}('${esc(c.id)}','${esc(request.id)}',true)">Bestätigen &amp; verknüpfen</button><button class="btn small danger" onclick="${request.databaseRequest?'reviewManagedCaseProcessRequest':'reviewCaseProcessLink'}('${esc(c.id)}','${esc(request.id)}',false)">Ablehnen</button></div>`:'';
    return `<article class="case-process-request"><div class="case-process-request-head"><div><span class="process-catalog-code">${esc(request.processCode)}</span><strong>${esc(request.processTitle||process?.title||request.processCode)}</strong></div><span class="tag ${statusTagClass(request.status)}">${esc(request.status)}</span></div><p>${esc(request.reason||'—')}</p><small>Erstellt von ${esc(request.requestedByName||'Steward')} · Tier ${esc(request.requestedTier||'—')} · ${fmtDateTime(request.createdAt)}</small>${request.reviewReason?`<p class="case-process-review-note"><b>Prüfvermerk:</b> ${esc(request.reviewReason)}</p>`:''}${actions}</article>`;
  }).join('')||'<div class="empty">Noch keine Prozessanfragen vorhanden.</div>';
  const archiveSubmitted=c.archiveWorkflow?.status==='submitted';
  const canCreate=!archiveSubmitted&&c.archiveWorkflow?.status!=='archived'&&!['Archiviert','Entschieden'].includes(c.status);
  return `<div class="pagehead"><div><div class="eyebrow">Aktenverwaltung · ${esc(c.stw)}</div><h1>Vorgänge verwalten</h1><p>${esc(c.event||'')} · Tier 1 und 2 können auch Tier-3-Prozesse anfragen. Tier 3 prüft die Anfrage und ordnet sie der Akte zu.</p></div><div class="actions"><button class="btn" onclick="go('caseform','${esc(c.id)}')">← Zur Akte</button>${currentTier()>=3?'<button class="btn gold" onclick="go(\'process-reviews\')">Prüfungsübersicht</button>':''}</div></div>
  <section class="panel case-process-management">
    ${archiveSubmitted?'<div class="note">Diese Akte wartet auf die Unterschrift im Application Center und den endgültigen Abschluss durch einen Tier-3-Manager.</div>':''}
    <div class="case-process-section-title"><div><span class="eyebrow">Aktive Zuordnungen</span><h2>Vorgänge dieser Akte</h2></div><span class="tag">${active.length} aktiv</span></div>
    <div class="case-process-list">${activeRows}</div>
    ${canCreate?`<form class="case-process-create" onsubmit="requestCaseProcess(event,'${esc(c.id)}')"><div><span class="eyebrow">${currentTier()===3?'Tier 3 · Direktanlage':`Tier ${currentTier()} · Anfrage an Tier 3`}</span><h3>Vorgang hinzufügen</h3><p>${currentTier()===3?'Tier 3 ordnet den Vorgang direkt zu.':'Die Anfrage erscheint gelb markiert in der Akte und wird erst nach Prüfung durch Tier 3 aktiviert.'}</p></div><div class="field"><label for="caseProcessCode">Prozess auswählen</label><select id="caseProcessCode" required><option value="">Prozess auswählen …</option>${available.map(process=>`<option value="${esc(process.code)}">${esc(process.code)} · ${esc(process.title)}${Number(process.minimumTier||1)>currentTier()?` · Tier ${Number(process.minimumTier||1)}`:''}</option>`).join('')}</select></div><div class="field"><label for="caseProcessReason">Auftrag / Begründung</label><textarea id="caseProcessReason" required maxlength="2000" rows="3" placeholder="Warum ist dieser Vorgang für die Akte erforderlich?"></textarea></div><button class="btn primary" type="submit">${currentTier()===3?'Vorgang anlegen':'Prozessanfrage senden'}</button></form>`:'<p class="note">Diese Akte ist abgeschlossen; weitere Vorgänge können nicht hinzugefügt werden.</p>'}
  </section>
  <section class="panel"><div class="case-process-section-title"><div><span class="eyebrow">Nachvollziehbare Freigabe</span><h2>Prüfungen &amp; Rückmeldungen</h2></div><span class="tag invest">${requests.filter(item=>item.status==='Tier-3-Prüfung ausstehend').length+legacyRequests.filter(item=>item.status==='Tier-3-Prüfung ausstehend').length} offen</span></div><div class="case-process-requests">${requestRows}</div></section>`;
}

function pageProcessReviews(){
  const pending=DB.caseProcessRequests.filter(request=>request.status==='Tier-3-Prüfung ausstehend').map(request=>({
    caseRecord:DB.cases.find(item=>item.id===request.case_id),
    request:{id:request.id,processCode:request.process_code,processTitle:request.process_title,reason:request.reason,requestedByName:request.requested_by_name,createdAt:request.created_at,requestedTier:request.requested_tier},
    kind:'request'
  })).filter(item=>item.caseRecord)
    .concat(DB.cases.flatMap(c=>(c.processLinkRequests||[])
    .filter(request=>request.status==='Tier-3-Prüfung ausstehend')
    .map(request=>({caseRecord:c,request,kind:'link'})))
    .concat(DB.cases.filter(c=>!caseSubmissionFor(c.id)&&Number(c.processWorkflow?.ownerTier)===3&&['Tier-3-Prüfung ausstehend','CEO-Entscheidung ausstehend'].includes(c.processWorkflow?.approvalStatus))
      .map(caseRecord=>({caseRecord,request:{processCode:caseRecord.processCode,processTitle:caseRecord.processTitle,reason:caseRecord.description,requestedByName:caseRecord.processWorkflow?.createdByName,createdAt:caseRecord.createdAt,status:caseRecord.processWorkflow?.approvalStatus},kind:'case'}))));
  return `<div class="pagehead"><div><div class="eyebrow">Arbeitsplatz Tier 3 · Freigaben</div><h1>Vorgangsprüfungen</h1><p>Offene Anfragen aus den Akten prüfen und begründet bestätigen oder ablehnen.</p></div><div class="actions"><button class="btn" onclick="go('tier-office-t3')">Tier-3-Arbeitsplatz</button><button class="btn" onclick="go('cases')">Alle Akten</button></div></div>
  <section class="panel"><div class="case-process-requests">${pending.map(({caseRecord,request,kind})=>`<article class="case-process-request"><div class="case-process-request-head"><div><span class="process-catalog-code">${esc(request.processCode||'Vorgang')}</span><strong>${esc(request.processTitle||findProcess(request.processCode)?.title||request.processCode||'Vorgang')}</strong></div><span class="tag invest">${esc(request.status||'Tier-3-Prüfung ausstehend')}</span></div><a class="case-process-case-link" href="#${kind==='link'?'case-processes':'caseform'}/${encodeURIComponent(caseRecord.id)}"><b>${esc(caseRecord.stw||'Akte')}</b> · ${esc(caseRecord.event||'Ohne Event')}</a><p>${esc(request.reason||'—')}</p><small>Angefragt von ${esc(request.requestedByName||'Steward')} · Tier ${esc(request.requestedTier||'—')} · ${fmtDateTime(request.createdAt)}</small><button class="btn small primary" onclick="go('${kind==='link'?'case-processes':'caseform'}','${esc(caseRecord.id)}')">Prüfen und entscheiden →</button></article>`).join('')||'<div class="empty"><b>Keine offenen Prüfungen</b>Neue Prozessanfragen und Akten warten hier auf eine Entscheidung.</div>'}</div></section>`;
}

async function loadCaseReviewProfiles(){
  if(currentTier()<3||!SUPABASE.client||CASE_REVIEW.profilesLoading||CASE_REVIEW.profilesLoaded) return;
  CASE_REVIEW.profilesLoading=true;
  CASE_REVIEW.profilesError='';
  try{
   const result=await SUPABASE.client.from('zfc_user_profiles').select('id,email,display_name,access_tier').order('display_name');
   if(result.error) throw result.error;
   DB.caseReviewProfiles=result.data||[];
   CASE_REVIEW.profilesLoaded=true;
  }catch(error){
   CASE_REVIEW.profilesError=`Mitarbeitendenliste konnte nicht geladen werden: ${error.message||error}`;
   console.error('Case review profile load failed',error);
  }finally{
   CASE_REVIEW.profilesLoading=false;
   if(ROUTE.page==='case-review-center') render();
  }
}
function pageCaseReviewCenter(){
  if(currentTier()<3) return '<div class="panel"><h2>Zugriff nicht freigegeben</h2><p>Das Application Center ist Tier 3 vorbehalten.</p></div>';
  if(!CASE_REVIEW.profilesLoaded&&!CASE_REVIEW.profilesLoading) loadCaseReviewProfiles();
  const pending=DB.caseSubmissions
   .filter(item=>!['approved','signed'].includes(item.status))
   .sort((a,b)=>new Date(b.updated_at||b.created_at||0)-new Date(a.updated_at||a.created_at||0));
  const signed=DB.caseSubmissions.filter(item=>item.status==='signed')
   .sort((a,b)=>new Date(b.updated_at||b.created_at||0)-new Date(a.updated_at||a.created_at||0));
  const cards=pending.map(item=>{
   const c=DB.cases.find(entry=>entry.id===item.case_id);
   if(!c) return '';
   const targetOptions=DB.caseReviewProfiles.map(profile=>`<option value="${esc(profile.id)}">${esc(profile.display_name||profile.email)} · Tier ${Number(profile.access_tier)}</option>`).join('');
   return `<article class="panel case-review-card"><div class="case-review-card-head"><div><span class="eyebrow">${item.route==='signature'?'Unterschriftsanfrage':'Prüfanfrage'} · ${esc(caseSubmissionStatusLabel(item.status))}</span><h2>${esc(c.stw||'Akte')} · ${esc(c.event||'Ohne Event')}</h2></div><span class="process-catalog-code">${esc(c.processCode||'AKTE')}</span></div><p>${esc(c.processTitle||c.description||'')}</p><div class="case-review-meta"><span>Eingereicht von ${esc(item.requested_by_name||'Mitarbeitenden')}</span><span>${fmtDateTime(item.created_at)}</span><span>Zuständig: ${esc(item.assigned_to_name||'Noch nicht zugewiesen')}</span></div>${item.review_note?`<p class="note">${esc(item.review_note)}</p>`:''}<div class="field"><label for="case-review-target-${esc(item.id)}">An Mitarbeitende weiterleiten</label><select id="case-review-target-${esc(item.id)}"><option value="">Mitarbeitende auswählen …</option>${targetOptions}</select></div><div class="actions"><button class="btn" onclick="go('caseform','${esc(c.id)}')">Akte öffnen / bearbeiten</button><button class="btn primary" onclick="actOnCaseSubmission('${esc(item.id)}','take')">Übernehmen</button><button class="btn" onclick="actOnCaseSubmission('${esc(item.id)}','return')">An Einreicher zurückgeben</button><button class="btn gold" onclick="actOnCaseSubmission('${esc(item.id)}','forward')">Weiterleiten</button>${item.route==='signature'?isTier3Manager()?`<button class="btn primary" onclick="actOnCaseSubmission('${esc(item.id)}','sign')">Unterschrift dokumentieren</button>`:'<span class="note">Finale Unterschrift nur durch Tier 3 Manager</span>':`<button class="btn primary" onclick="actOnCaseSubmission('${esc(item.id)}','approve')">Prüfung freigeben</button>`}</div></article>`;
  }).join('');
  const signedCards=signed.map(item=>{
   const c=DB.cases.find(entry=>entry.id===item.case_id);
   if(!c) return '';
   const signoff=(item.history||[]).slice(-1)[0]||{};
   return `<article class="panel case-review-card"><div class="case-review-card-head"><div><span class="eyebrow">Unterschriftsanfrage · ${esc(caseSubmissionStatusLabel(item.status))}</span><h2>${esc(c.stw||'Akte')} · ${esc(c.event||'Ohne Event')}</h2></div><span class="tag decided">Unterschrieben</span></div><div class="case-review-meta"><span>Eingereicht von ${esc(item.requested_by_name||'Mitarbeitenden')}</span><span>Unterschrieben von ${esc(signoff.actorName||'Tier-3-Manager')}</span><span>${fmtDateTime(signoff.ts||item.updated_at||item.created_at)}</span></div><button class="btn" onclick="go('caseform','${esc(c.id)}')">Unterschriebene Akte öffnen</button></article>`;
  }).join('');
  return `<div class="pagehead"><div><div class="eyebrow">Tier 3 · Application Center</div><h1>Akten <b>prüfen &amp; unterzeichnen</b></h1><p>Hier erscheinen Akten, die Mitarbeitende zur Prüfung oder Unterschrift eingereicht haben. Übernimm sie, bearbeite sie, gib sie zurück oder weise sie gezielt weiter.</p></div><span class="tier-office-badge">TIER 3</span></div>${CASE_REVIEW.profilesError?`<p class="error">${esc(CASE_REVIEW.profilesError)}</p>`:''}${CASE_REVIEW.profilesLoading?'<div class="panel">Mitarbeitendenliste wird geladen …</div>':''}<section class="case-review-queue">${cards||'<div class="panel empty"><b>Keine offenen Aktenübergaben.</b><p>Eingereichte Prüf- und Unterschriftsanfragen erscheinen hier.</p></div>'}</section>${signedCards?`<section class="case-review-queue"><div class="sectiontitle">Abgeschlossene Unterschriften</div>${signedCards}</section>`:''}`;
}
async function submitCaseForReview(caseId,route){
  if(!SUPABASE.client||currentTier()<1||!['review','signature'].includes(route)){
   showAccessNotice('Für die Aktenübergabe ist eine angemeldete Tier-Stufe und eine sichere Supabase-Verbindung erforderlich.');
   return;
  }
  const c=DB.cases.find(item=>item.id===caseId);
  if(!c||c.archiveWorkflow?.status==='archived'||c.status==='Archiviert'){
   showAccessNotice('Diese Akte ist nicht verfügbar oder bereits endgültig archiviert.');
   return;
  }
  const reason=window.prompt(route==='signature'?'Hinweis zur Unterschrift:':'Hinweis zur Prüfung:','');
  if(reason===null) return;
  if(!reason.trim()){ showAccessNotice('Bitte einen kurzen Übergabehinweis eintragen.'); return; }
  const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const latestResult=await SUPABASE.client.from('zfc_case_submissions').select('*').eq('case_id',caseId).order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(latestResult.error){ showAccessNotice(`Aktenstatus konnte nicht geprüft werden: ${latestResult.error.message}`); return; }
  const existing=latestResult.data;
  if(existing&&!['returned','forwarded'].includes(existing.status)){
   showAccessNotice('Diese Akte befindet sich bereits in einem aktiven oder abgeschlossenen Prüfablauf.');
   return;
  }
  if(existing&&existing.assigned_to!==actorId){
   showAccessNotice('Nur die aktuell zugewiesene Person kann eine zurückgegebene oder weitergeleitete Akte erneut einsenden.');
   return;
  }
  const now=new Date().toISOString();
  const action=existing?'resubmitted':'submitted';
  const directSignature=route==='signature'&&isTier3Manager();
  const history=[...(existing?.history||[])];
  if(directSignature&&existing){
    history.push({
      id:uid(),action:'submitted_and_signed',actionLabel:'Direkt unterschrieben',
      actorId,actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',actorTier:currentTier(),reason:reason.trim(),ts:now
    });
  }else{
    history.push({
      id:uid(),action,actionLabel:route==='signature'?'Zur Unterschrift eingereicht':'Zur Prüfung eingereicht',
      actorId,actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',actorTier:currentTier(),reason:reason.trim(),ts:now
    });
    if(directSignature){
      history.push({
        id:uid(),action:'submitted_and_signed',actionLabel:'Direkt unterschrieben',
        actorId,actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',actorTier:currentTier(),reason:reason.trim(),ts:now
      });
    }
  }
  const payload={
   case_id:caseId,route,status:directSignature?'signed':route==='signature'?'awaiting_signature':'awaiting_review',
   requested_by:actorId,requested_by_name:AUTH.profile?.display_name||AUTH.profile?.email||'',
   requested_tier:currentTier(),assigned_to:directSignature?actorId:null,assigned_to_name:directSignature?(AUTH.profile?.display_name||AUTH.profile?.email||''):'',
   review_note:directSignature?reason.trim():'',history,updated_at:now
  };
  const result=existing
   ?await SUPABASE.client.from('zfc_case_submissions').update(payload).eq('id',existing.id).eq('status',existing.status).select('*').single()
   :await SUPABASE.client.from('zfc_case_submissions').insert({...payload,created_by:actorId,created_by_name:AUTH.profile?.display_name||AUTH.profile?.email||'',created_at:now}).select('*').single();
  if(result.error){ console.error('Case submission failed',result.error); showAccessNotice(`Akte konnte nicht eingereicht werden: ${result.error.message}`); return; }
  const index=DB.caseSubmissions.findIndex(item=>item.id===result.data.id);
  if(index<0) DB.caseSubmissions.push(result.data); else DB.caseSubmissions[index]=result.data;
  showAccessNotice(directSignature?'Akte mit meiner Unterschrift eingereicht.':route==='signature'?'Akte zur Unterschrift eingereicht.':'Akte zur Prüfung eingereicht.');
  render();
}
async function actOnCaseSubmission(submissionId,action){
  if(currentTier()<3||!SUPABASE.client){ showAccessNotice('Nur Tier 3 kann Aktenübergaben bearbeiten.'); return; }
  const submission=DB.caseSubmissions.find(item=>item.id===submissionId);
  const c=DB.cases.find(item=>item.id===submission?.case_id);
  if(!submission||!c||['approved','signed'].includes(submission.status)){ showAccessNotice('Diese Aktenübergabe ist nicht mehr offen.'); return; }
  if(action==='sign'&&(!isTier3Manager()||submission.route!=='signature')){
   showAccessNotice('Die finale Unterschrift ist ausschließlich Tier-3-Managern für Unterschriftsanfragen vorbehalten.');
   return;
  }
  let status='',target=null,reason='';
  if(action==='take'){ status='in_progress';target=AUTH.profile;reason='Tier 3 hat die Bearbeitung übernommen.'; }
  else if(action==='return'){ status='returned';target=DB.caseReviewProfiles.find(item=>item.id===submission.requested_by);reason=window.prompt('Korrektur- oder Ergänzungsauftrag an den Einreicher:','')?.trim()||''; }
  else if(action==='forward'){
   const targetId=document.getElementById(`case-review-target-${submission.id}`)?.value||'';
   target=DB.caseReviewProfiles.find(item=>item.id===targetId);
   if(!target){ showAccessNotice('Bitte eine Person für die Weiterleitung auswählen.'); return; }
   status='forwarded';reason=window.prompt(`Arbeitsauftrag an ${target.display_name||target.email}:`,'')?.trim()||'';
  }else if(action==='approve'){ status='approved';reason=window.prompt('Prüfvermerk / Freigabegrund:','')?.trim()||''; }
  else if(action==='sign'){ status='signed';reason=window.prompt('Unterschriftsvermerk:','')?.trim()||''; }
  if(!reason){ showAccessNotice('Bitte einen nachvollziehbaren Prüf- oder Arbeitsvermerk eintragen.'); return; }
  if(['return','forward'].includes(action)&&!target){ showAccessNotice('Zielperson konnte nicht ermittelt werden.'); return; }
  const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const now=new Date().toISOString();
  const actionLabel={take:'Bearbeitung übernommen',return:'Zur Korrektur an Einreicher zurückgegeben',forward:'An Mitarbeitende weitergeleitet',approve:'Prüfung freigegeben',sign:'Unterschrift dokumentiert'}[action];
  const history=[...(submission.history||[]),{
   id:uid(),action,actionLabel,actorId,actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',
   actorTier:currentTier(),reason,ts:now
  }];
  const previous=JSON.parse(JSON.stringify(c));
  if(['return','forward','approve','sign'].includes(action)){
   c.assignedToId=target?.id||'';
   c.assignedToName=target?.display_name||target?.email||'';
   if(c.processCode){
     const ownerTier=action==='approve'||action==='sign'?0:Number(target?.access_tier||1);
     const approvalStatus=action==='approve'||action==='sign'?'Freigegeben':
       ownerTier>=3?'Tier-3-Prüfung ausstehend':'Zur Ergänzung zurückgegeben';
     c.processWorkflow={...(c.processWorkflow||{}),ownerTier,approvalStatus,
       nextAction:action==='approve'?'Prüfung abgeschlossen.':action==='sign'?'Unterzeichnet und freigegeben.':reason,
       history:[...(c.processWorkflow?.history||[]),{
         id:uid(),action:`case_${action}`,actionLabel,actorId,actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',
         actorTier:3,reason,ts:Date.now()
       }]
     };
   }
   c.history=[...(c.history||[]),{ts:Date.now(),actorId,actorTier:3,text:`${actionLabel}: ${reason}`}];
   c.updatedAt=Date.now();
   addCaseActivity(c,actionLabel);
   const saved=await persistCaseMutation(c,previous,'Akte konnte nicht aktualisiert werden.');
   if(!saved) return;
  }
  const result=await SUPABASE.client.from('zfc_case_submissions').update({
   status,assigned_to:target?.id||null,assigned_to_name:target?.display_name||target?.email||'',
   review_note:reason,history,updated_at:now
  }).eq('id',submission.id).eq('status',submission.status).select('*').single();
  if(result.error){
   if(['return','forward','approve','sign'].includes(action)) await persistCaseMutation(c,previous,'Akte konnte nach fehlgeschlagener Übergabe nicht zurückgesetzt werden.');
   console.error('Case review action failed',result.error);
   showAccessNotice(`Aktion im Application Center konnte nicht gespeichert werden: ${result.error.message}`);
   return;
  }
  const index=DB.caseSubmissions.findIndex(item=>item.id===result.data.id);
  if(index>=0) DB.caseSubmissions[index]=result.data; else DB.caseSubmissions.push(result.data);
  showAccessNotice(`Aktenübergabe aktualisiert: ${actionLabel}.`);
  render();
}

const DAMAGE_CLAIM_STATUSES={
  draft:'Entwurf',review:'In Prüfung',evidence_requested:'Nachweise angefordert',
  approved:'Anerkannt',rejected:'Abgelehnt',assigned:'Weitergeleitet / Kosten zugewiesen',closed:'Abgeschlossen'
};
function damageClaimStatusLabel(status){ return DAMAGE_CLAIM_STATUSES[status]||status||'Unbekannt'; }
function loadVehicleDamageClaims(){
  if(currentTier()<3||DAMAGE_CLAIMS.loading||DAMAGE_CLAIMS.loaded) return;
  if(!SUPABASE.client){ DAMAGE_CLAIMS.error='Sichere Supabase-Verbindung nicht verfügbar.'; return; }
  DAMAGE_CLAIMS.loading=true;
  DAMAGE_CLAIMS.error='';
  SUPABASE.client.from('zfc_vehicle_damage_claims').select('*').order('updated_at',{ascending:false})
    .then(result=>{
      if(result.error) throw result.error;
      DB.vehicleDamageClaims=result.data||[];
      DAMAGE_CLAIMS.loaded=true;
    })
    .catch(error=>{
      DAMAGE_CLAIMS.error=`Schadenakten konnten nicht geladen werden: ${error.message||error}. Bitte die Datenbankmigration zfc_vehicle_damage_claims ausführen und die Berechtigungen prüfen.`;
      console.error('Vehicle damage claims load failed',error);
    })
    .finally(()=>{
      DAMAGE_CLAIMS.loading=false;
      if(ROUTE.page==='vehicle-damage-claims') render();
    });
}
function damageClaimTeamName(teamId){ return teamById(teamId)?.name||'—'; }
function damageClaimMoney(amount,currency='EUR'){
  const parsed=Number(amount||0);
  return Number.isFinite(parsed)?parsed.toLocaleString('de-DE',{style:'currency',currency}):'—';
}
function damageClaimPaymentSummary(claim){
  const details=claim?.details||{}, currency=details.currency||'EUR';
  const amount=details.invoice_amount||details.estimate_amount||0;
  if(details.insurance_covered) return `ZFC Care Insurance · Kostenübernahme ${damageClaimMoney(details.insurer_amount||amount,currency)} · Teamanteil ${damageClaimMoney(0,currency)}`;
  if(details.payment_responsibility==='causing_team') return `Verursachendes Team: ${damageClaimTeamName(details.causing_team_id)} · ${damageClaimMoney(amount,currency)}`;
  if(details.payment_responsibility==='affected_team') return `Geschädigtes / eigenes Team: ${damageClaimTeamName(details.affected_team_id)} · ${damageClaimMoney(amount,currency)}`;
  return 'Kostenträger noch nicht festgelegt';
}
function damageClaimHistoryEntry(action,reason){
  return {id:uid(),action,reason,actorId:AUTH.profile?.id||AUTH.session?.user?.id||'',
    actorName:AUTH.profile?.display_name||AUTH.profile?.email||'Tier 3',actorTier:currentTier(),ts:new Date().toISOString()};
}
function pageVehicleDamageClaims(id){
  if(currentTier()<3) return '<div class="panel"><h2>Zugriff nicht freigegeben</h2><p>Schadenmeldungen sind vertraulich und nur für Tier 3 und Tier-3-Manager freigegeben.</p></div>';
  if(!TEAM_PORTAL.loaded&&!TEAM_PORTAL.loading&&!TEAM_PORTAL.error) loadTeamPortalData();
  if(!DAMAGE_CLAIMS.loaded&&!DAMAGE_CLAIMS.loading&&!DAMAGE_CLAIMS.error) loadVehicleDamageClaims();
  if(DAMAGE_CLAIMS.loading) return '<div class="pagehead"><div><div class="eyebrow">Tier 3 · ZFC Care Insurance</div><h1>Fahrzeugschäden</h1></div></div><div class="panel">Schadenakten werden geladen …</div>';
  if(DAMAGE_CLAIMS.error) return `<div class="pagehead"><div><div class="eyebrow">Tier 3 · ZFC Care Insurance</div><h1>Fahrzeugschäden</h1></div></div><div class="panel"><div class="case-document-error" role="alert">${esc(DAMAGE_CLAIMS.error)}</div><button class="btn primary" onclick="retryVehicleDamageClaims()">Erneut laden</button></div>`;
  if(id==='new') return pageVehicleDamageClaimForm(null);
  if(id){
    const claim=DB.vehicleDamageClaims.find(item=>item.id===id);
    return claim?pageVehicleDamageClaimForm(claim):`<div class="panel"><h2>Schadenakte nicht gefunden</h2><button class="btn" onclick="go('vehicle-damage-claims')">Zur Übersicht</button></div>`;
  }
  const claims=DB.vehicleDamageClaims.slice().sort((a,b)=>new Date(b.updated_at||0)-new Date(a.updated_at||0));
  const rows=claims.map(claim=>{
    const details=claim.details||{};
    return `<tr class="rowlink" onclick="go('vehicle-damage-claims','${escAttr(claim.id)}')"><td class="pts">${esc(claim.claim_number||'—')}</td><td>${esc(details.event||details.location||'—')}<small>${esc(details.incident_date||'')}</small></td><td>${esc(damageClaimTeamName(details.causing_team_id))}</td><td>${esc(details.vehicle_number||details.vehicle_model||'—')}</td><td><span class="tag ${claim.status==='approved'||claim.status==='closed'?'decided':claim.status==='rejected'?'open':'invest'}">${esc(damageClaimStatusLabel(claim.status))}</span></td><td>${esc(damageClaimPaymentSummary(claim))}</td></tr>`;
  }).join('');
  return `<div class="pagehead"><div><div class="eyebrow">Tier 3 · Versicherung &amp; Schadensersatz</div><h1>Fahrzeug-<b>Schadenmeldungen</b></h1><p>Schaden aufnehmen, Belege und Rechnungen nachhalten, Haftung zuweisen oder die ZFC Care Insurance einschalten.</p></div><div class="actions"><button class="btn" onclick="retryVehicleDamageClaims()">Neu laden</button><button class="btn primary" onclick="go('vehicle-damage-claims','new')">+ Schadenmeldung erstellen</button></div></div>
    ${damageClaimWorkflowGuide()}
    <section class="panel damage-claims-list"><div class="damage-section-heading"><div><span class="eyebrow">Zentrale Schadenakten</span><h2>Alle Meldungen</h2></div><span class="tag">${claims.length} Akten</span></div><div class="table-scroll"><table><thead><tr><th>Aktennummer</th><th>Vorfall</th><th>Verursachendes Team</th><th>Fahrzeug</th><th>Status</th><th>Kostenträger</th></tr></thead><tbody>${rows||'<tr><td colspan="6"><div class="empty">Noch keine Schadenmeldungen erfasst.</div></td></tr>'}</tbody></table></div><p class="footer-note">Diese Schadenakten führen keine Buchung in den Team-Finanzen aus. Die Zuordnung wird für die externe Abrechnung dokumentiert.</p></section>`;
}
function teamPortalClaimLinkedRecords(claim){
  const records=TEAM_PORTAL.items.filter(item=>item.claim_id===claim.id);
  if(!records.length) return '';
  return `<section class="panel team-portal-claim-links"><div class="damage-section-heading"><div><span class="eyebrow">Teamportal-Verknüpfungen</span><h2>Versicherung &amp; Teamunterlagen</h2></div><span class="tag">${records.length} verknüpft</span></div><div class="team-portal-linked-list">${records.map(item=>`<div><div><strong>${esc(teamPortalItemTitle(item))}</strong><span>${esc(damageClaimTeamName(item.team_id))} · ${esc(teamPortalStatusLabel(item.status))}</span></div><button class="btn small" onclick="go('team-portal',${escAttr(JSON.stringify(item.team_id))})">Teamportal öffnen</button></div>`).join('')}</div></section>`;
}
function damageClaimWorkflowGuide(){
  const steps=[
    ['01 · Meldung aufnehmen','Tier 3 legt eine Schadenakte mit Vorfall, Fahrzeug, Teams, Beschreibung und erster Kostenschätzung an. Danach wird sie gespeichert.'],
    ['02 · Nachweise sichern','Beweisreferenzen, Werkstattangaben, Kostenvoranschlag und später Rechnung/Einzelpositionen ergänzen. Fehlende Unterlagen können angefordert werden.'],
    ['03 · Prüfen & entscheiden','Zur Prüfung weiterleiten, Nachweise anfordern, begründet anerkennen oder ablehnen. Jede Aktion landet mit Bearbeiter, Tier, Zeit und Begründung im Verlauf.'],
    ['04 · Kostenträger festlegen','Kosten dem verursachenden oder geschädigten/eigenen Team zuweisen oder per ZFC-Care-Schaltfläche als versichert markieren. Versicherungsschutz setzt den Teamanteil auf 0.'],
    ['05 · Abrechnung abschließen','Gesamte Schadenakte als PDF herunterladen. Falls Rechnungsdaten vorliegen, enthält dasselbe PDF zusätzlich eine Abrechnungsseite mit Betrag, Positionen, Kostenträger und Versicherungsentscheidung.'],
    ['06 · Extern abrechnen','PDF und Belege an das zuständige Team bzw. die Liga weitergeben und Zahlung außerhalb dieses Systems buchen. Hier werden keine Teamkonten belastet.']
  ];
  return `<section class="panel damage-workflow-guide"><div class="damage-section-heading"><div><span class="eyebrow">Arbeitsanleitung</span><h2>Vom Vorfall zur nachvollziehbaren Abrechnung</h2></div><span class="tag">Tier 3</span></div><div class="damage-workflow-steps">${steps.map(([title,text])=>`<article><b>${title}</b><span>${text}</span></article>`).join('')}</div></section>`;
}
function pageVehicleDamageClaimForm(claim){
  DAMAGE_CLAIMS.editingUpdatedAt=claim?.updated_at||'';
  const details=claim?.details||{}, isNew=!claim, locked=claim?.status==='closed';
  const textField=(key,label,placeholder='',type='text')=>`<div class="field"><label for="damage_${key}">${label}</label><input id="damage_${key}" type="${type}" value="${escAttr(details[key]||'')}" placeholder="${escAttr(placeholder)}" ${locked?'disabled':''}></div>`;
  const areaField=(key,label,placeholder='',rows=3)=>`<div class="field"><label for="damage_${key}">${label}</label><textarea id="damage_${key}" rows="${rows}" placeholder="${escAttr(placeholder)}" ${locked?'disabled':''}>${esc(details[key]||'')}</textarea></div>`;
  const teamField=(key,label)=>`<div class="field"><label for="damage_${key}">${label}</label><select id="damage_${key}" ${locked?'disabled':''}>${teamOptions(details[key]||'',true)}</select></div>`;
  const currencyOptions=['EUR','CHF','USD','GBP'].map(currency=>`<option value="${currency}" ${(details.currency||'EUR')===currency?'selected':''}>${currency}</option>`).join('');
  const history=Array.isArray(claim?.history)?claim.history:[];
  return `<div class="pagehead"><div><div class="eyebrow">Tier 3 · Schadenakte ${esc(claim?.claim_number||'Neue Meldung')}</div><h1>${isNew?'Neue Fahrzeug-':'Fahrzeug-'}<b>Schadenmeldung</b></h1></div><div class="actions"><button class="btn" onclick="go('vehicle-damage-claims')">← Schadenakten</button>${claim?`<button class="btn gold" onclick="downloadVehicleDamageClaimPdf('${escAttr(claim.id)}')">Akte + Abrechnung als PDF</button>`:''}</div></div>
    <section class="panel damage-claim-form"><div class="damage-section-heading"><div><span class="eyebrow">Schadenbericht</span><h2>Vorfall &amp; Beteiligte</h2></div><span class="tag ${claim?.status==='approved'||claim?.status==='closed'?'decided':'invest'}">${esc(damageClaimStatusLabel(claim?.status||'draft'))}</span></div>
      <div class="grid cols-3">${textField('incident_date','Datum des Vorfalls','','date')}${textField('event','Event / Grand Prix','z. B. GP Monaco')}${textField('session','Session','Rennen / Qualifying')}${textField('location','Strecke / Ort','Kurve, Boxengasse, Bereich')}${textField('time_or_lap','Zeitpunkt / Runde','z. B. Runde 24, 18:42')}${textField('reporter_name','Meldung aufgenommen von','Name')}</div>
      <div class="sectiontitle">Fahrzeug und Teams</div><div class="grid cols-3">${textField('vehicle_number','Fahrzeugnummer','Startnummer / Kennung')}${textField('vehicle_model','Fahrzeug / Modell','Fahrzeugtyp')}${textField('vehicle_owner','Fahrzeugeigentümer / Team','Team oder Liga')}${textField('driver_name','Fahrer / Beteiligte','Name')}${teamField('causing_team_id','Mutmaßlich verursachendes Team')}${teamField('affected_team_id','Geschädigtes / eigenes Team')}${teamField('assigned_team_id','Zugewiesenes Schadenersatz-Team')}</div>
      <div class="sectiontitle">Schadensbild und Nachweise</div>${areaField('circumstances','Sachverhalt / Ablauf','Was ist wann und wie passiert?',4)}${areaField('damage_description','Beschädigungen und Folgen','Betroffene Teile, Ausfallzeit, Auswirkungen',3)}${areaField('impact_on_event','Auswirkung auf Event / Betrieb','Ausfall, Reparaturbedarf oder Folgeschaden',2)}${areaField('evidence','Nachweise / Belegreferenzen','Je Zeile eine Beschreibung plus URL, Dateiablage-ID oder andere eindeutige Referenz.',3)}
      <div class="sectiontitle">Kostenvoranschlag und Rechnung</div><div class="grid cols-3">${textField('repair_shop','Werkstatt / Anbieter','Name')}${textField('estimate_amount','Kostenvoranschlag','','number')}${`<div class="field"><label for="damage_currency">Währung</label><select id="damage_currency" ${locked?'disabled':''}>${currencyOptions}</select></div>`}${textField('invoice_number','Rechnungsnummer','falls vorhanden')}${textField('invoice_date','Rechnungsdatum','','date')}${textField('invoice_amount','Rechnungsbetrag','','number')}${textField('payment_due','Zahlungsziel / Frist','','date')}</div>${areaField('invoice_items','Rechnungspositionen','Je Zeile Position, Menge und Betrag aufführen.',3)}
      <div class="sectiontitle">Versicherung &amp; Entscheidung</div><div class="grid cols-2">${textField('insurer_reference','ZFC-Care-Vorgangsnummer / Referenz','falls vorhanden')}${textField('insurer_amount','Von ZFC Care übernommener Betrag','','number')}</div>${areaField('decision_reason','Prüf- / Entscheidungsbegründung','Begründung und offene Punkte',3)}
      ${claim?`<div class="damage-payment-summary"><strong>Aktuelle Kostenzuordnung</strong><span>${esc(damageClaimPaymentSummary(claim))}</span><small>Nur Dokumentation für die externe Abrechnung; es wird keine Team-Finanzbuchung erzeugt.</small></div>`:''}
      <div class="actions damage-form-actions">${locked?'<span class="tag decided">Abgeschlossen · schreibgeschützt</span>':`<button class="btn primary" onclick="saveVehicleDamageClaim('${escAttr(claim?.id||'')}')">${isNew?'Schadenakte speichern':'Änderungen speichern'}</button>`}${claim?`<button class="btn gold" onclick="downloadVehicleDamageClaimPdf('${escAttr(claim.id)}')">Gesamtdokument als PDF</button>`:''}</div>
    </section>
    ${claim?teamPortalClaimLinkedRecords(claim):''}
    ${claim&&!locked?damageClaimActions(claim):''}
    ${claim?`<section class="panel"><div class="damage-section-heading"><div><span class="eyebrow">Audit Trail</span><h2>Bearbeitungsverlauf</h2></div><span class="tag">${history.length} Schritte</span></div><div class="damage-history">${history.slice().reverse().map(item=>`<article><b>${esc(item.action||'Bearbeitung')}</b><span>${fmtDateTime(item.ts)} · ${esc(item.actorName||'—')} · Tier ${esc(item.actorTier||'—')}</span><p>${esc(item.reason||'—')}</p></article>`).join('')||'<div class="empty">Noch keine Bearbeitungsschritte.</div>'}</div></section>`:''}`;
}
function damageClaimActions(claim){
  const status=claim.status, actions=[];
  if(['draft','evidence_requested'].includes(status)) actions.push(['submit_review','Zur Prüfung geben','primary']);
  if(status==='review') actions.push(['request_evidence','Nachweise anfordern','']);
  if(['review','evidence_requested'].includes(status)) actions.push(['approve','Schaden anerkennen','primary'],['reject','Schaden ablehnen','danger']);
  if(['review','evidence_requested','approved','assigned'].includes(status)) actions.push(['insure','ZFC Care Insurance übernimmt','insurance']);
  if(status==='rejected') actions.push(['reopen','Prüfung wieder aufnehmen','']);
  if(['approved','assigned'].includes(status)) actions.push(['assign','An Schadenersatz-Team zuweisen','gold'],['charge_causing','Kosten dem verursachenden Team zuweisen',''],['charge_own','Kosten dem eigenen Team zuweisen','']);
  if(['approved','assigned','rejected'].includes(status)) actions.push(['close','Vorgang abschließen','']);
  if(!actions.length) return '';
  return `<section class="panel damage-action-panel"><div class="damage-section-heading"><div><span class="eyebrow">Nächster Bearbeitungsschritt</span><h2>Entscheidung dokumentieren</h2></div></div><p>Vor der Kosten- oder Versicherungsentscheidung bitte die Aktenangaben speichern. Jede Aktion verlangt einen Begründungsvermerk und wird im Verlauf protokolliert.</p><div class="actions">${actions.map(([action,label,style])=>`<button class="btn ${style||''}" onclick="actOnVehicleDamageClaim('${escAttr(claim.id)}','${action}')">${label}</button>`).join('')}</div></section>`;
}
function readVehicleDamageClaimDetails(){
  const keys=['incident_date','event','session','location','time_or_lap','reporter_name','vehicle_number','vehicle_model','vehicle_owner','driver_name','causing_team_id','affected_team_id','assigned_team_id','circumstances','damage_description','impact_on_event','evidence','repair_shop','estimate_amount','invoice_number','invoice_date','invoice_amount','payment_due','invoice_items','insurer_reference','insurer_amount','decision_reason'];
  const details={};
  keys.forEach(key=>details[key]=document.getElementById(`damage_${key}`)?.value.trim()||'');
  details.currency=document.getElementById('damage_currency')?.value||'EUR';
  return details;
}
function applyVehicleDamageClaimChange(payload){
  const row=payload.new||payload.old;
  if(!row?.id) return;
  const index=DB.vehicleDamageClaims.findIndex(claim=>claim.id===row.id);
  if(payload.eventType==='DELETE'){
    if(index>=0) DB.vehicleDamageClaims.splice(index,1);
  }else if(index<0||Date.parse(row.updated_at||0)>=Date.parse(DB.vehicleDamageClaims[index].updated_at||0)){
    if(index<0) DB.vehicleDamageClaims.unshift(row);
    else DB.vehicleDamageClaims[index]=row;
  }
  if(ROUTE.page==='vehicle-damage-claims'&&!ROUTE.id) render();
}
async function saveVehicleDamageClaim(id=''){
  if(currentTier()<3||!SUPABASE.client){ showAccessNotice('Schadenakten können nur durch Tier 3 mit aktiver Supabase-Verbindung gespeichert werden.'); return; }
  if(id&&DB.vehicleDamageClaims.find(item=>item.id===id)?.status==='closed'){ showAccessNotice('Abgeschlossene Schadenakten sind schreibgeschützt.'); return; }
  const details=readVehicleDamageClaimDetails();
  if(!details.incident_date||!details.event||!details.vehicle_number||!details.causing_team_id||!details.affected_team_id||!details.circumstances||!details.damage_description){
    showAccessNotice('Bitte Datum, Event, Fahrzeugnummer, verursachendes und geschädigtes Team sowie Sachverhalt und Schaden ausfüllen.');
    return;
  }
  const existing=id?DB.vehicleDamageClaims.find(item=>item.id===id):null;
  if(id&&!existing){ showAccessNotice('Diese Schadenakte ist nicht mehr verfügbar.'); return; }
  const expectedUpdatedAt=existing?(DAMAGE_CLAIMS.editingUpdatedAt||existing.updated_at):'';
  if(existing&&expectedUpdatedAt!==existing.updated_at){
    showAccessNotice('Diese Schadenakte wurde während deiner Bearbeitung geändert. Deine Eingaben bleiben erhalten. Öffne die aktuelle Akte erneut und übertrage deine Änderungen.');
    return;
  }
  const history=[...(existing?.history||[]),damageClaimHistoryEntry(existing?'Aktenangaben aktualisiert':'Schadenmeldung erstellt',existing?'Formulardaten und Belegangaben gespeichert.':'Schadenmeldung als Entwurf angelegt.')];
  const payload={
    id:existing?.id||uid(),
    claim_number:existing?.claim_number||`ZFC-SCH-${new Date().getFullYear()}-${uid().slice(0,8).toUpperCase()}`,
    status:existing?.status||'draft',details,history,updated_at:new Date().toISOString()
  };
  const query=existing
    ?SUPABASE.client.from('zfc_vehicle_damage_claims').update(payload).eq('id',existing.id).eq('updated_at',expectedUpdatedAt).select('*').single()
    :SUPABASE.client.from('zfc_vehicle_damage_claims').insert(payload).select('*').single();
  let result;
  try{
    result=await query;
  }catch(error){
    console.error('Vehicle damage claim save failed',error);
    showAccessNotice(`Schadenakte konnte nicht gespeichert werden: ${error.message||error}`);
    return;
  }
  if(result.error){
    console.error('Vehicle damage claim save failed',result.error);
    if(existing&&result.error.code==='PGRST116'){
      let latestData=null;
      let refreshError=null;
      try{
        const latest=await SUPABASE.client.from('zfc_vehicle_damage_claims').select('*').eq('id',existing.id).maybeSingle();
        if(latest.error) throw latest.error;
        latestData=latest.data;
        if(latestData) applyVehicleDamageClaimChange({eventType:'UPDATE',new:latestData});
      }catch(error){
        refreshError=error;
        console.error('Latest vehicle damage claim could not be loaded after a save conflict',error);
      }
      showAccessNotice(latestData
        ?'Diese Schadenakte wurde zwischenzeitlich geändert. Deine Eingaben bleiben erhalten; öffne die aktuelle Akte erneut und übertrage deine Änderungen.'
        :refreshError
          ?`Diese Schadenakte wurde zwischenzeitlich geändert, aber der aktuelle Stand konnte nicht geladen werden: ${refreshError.message||refreshError}`
          :'Diese Schadenakte ist nicht mehr verfügbar. Deine Eingaben bleiben erhalten.');
      return;
    }
    showAccessNotice(`Schadenakte konnte nicht gespeichert werden: ${result.error.message}`);
    return;
  }
  const index=DB.vehicleDamageClaims.findIndex(item=>item.id===result.data.id);
  if(index<0) DB.vehicleDamageClaims.unshift(result.data); else DB.vehicleDamageClaims[index]=result.data;
  showAccessNotice('Schadenakte wurde sicher gespeichert.');
  go('vehicle-damage-claims',result.data.id);
}
async function actOnVehicleDamageClaim(id,action){
  if(currentTier()<3||!SUPABASE.client){ showAccessNotice('Nur Tier 3 kann Schadenakten bearbeiten.'); return; }
  const claim=DB.vehicleDamageClaims.find(item=>item.id===id);
  if(!claim||claim.status==='closed'){ showAccessNotice('Diese Schadenakte ist nicht mehr bearbeitbar.'); return; }
  const transitions={
    submit_review:{from:['draft','evidence_requested'],to:'review',label:'Zur Prüfung gegeben'},
    request_evidence:{from:['review'],to:'evidence_requested',label:'Nachweise angefordert'},
    approve:{from:['review','evidence_requested'],to:'approved',label:'Schaden anerkannt'},
    reject:{from:['review','evidence_requested'],to:'rejected',label:'Schaden abgelehnt'},
    reopen:{from:['rejected'],to:'review',label:'Prüfung wieder aufgenommen'},
    assign:{from:['approved','assigned'],to:'assigned',label:'An Schadenersatz-Team zugewiesen'},
    insure:{from:['review','evidence_requested','approved','assigned'],to:'approved',label:'ZFC Care Insurance übernimmt die Kosten'},
    charge_causing:{from:['approved','assigned'],to:'assigned',label:'Kosten dem verursachenden Team zugewiesen'},
    charge_own:{from:['approved','assigned'],to:'assigned',label:'Kosten dem geschädigten / eigenen Team zugewiesen'},
    close:{from:['approved','assigned','rejected'],to:'closed',label:'Schadenakte abgeschlossen'}
  };
  const transition=transitions[action];
  if(!transition||!transition.from.includes(claim.status)){ showAccessNotice('Dieser Bearbeitungsschritt ist für den aktuellen Status nicht vorgesehen.'); return; }
  const details={...(claim.details||{})};
  if(action==='assign'&&!details.assigned_team_id){ showAccessNotice('Bitte zuerst das zugewiesene Schadenersatz-Team auswählen und die Akte speichern.'); return; }
  if(['charge_causing','charge_own'].includes(action)&&!details[action==='charge_causing'?'causing_team_id':'affected_team_id']){
    showAccessNotice('Für diese Kostenzuordnung fehlt das betroffene Team.'); return;
  }
  const promptText=action==='insure'?'Begründung / Versicherungsreferenz für die Kostenübernahme:':
    action==='reject'?'Begründung für die Ablehnung:':
    action==='request_evidence'?'Welche Nachweise fehlen noch?':
    action==='assign'?'Arbeitsauftrag an das Schadenersatz-Team:':'Begründung / Bearbeitungsvermerk:';
  const reason=window.prompt(promptText,'')?.trim()||'';
  if(!reason){ showAccessNotice('Bitte einen nachvollziehbaren Bearbeitungsvermerk eintragen.'); return; }
  if(action==='insure'){
    details.insurance_covered=true;
    details.payment_responsibility='insurance';
    details.insurer_amount=details.insurer_amount||details.invoice_amount||details.repair_estimate||details.estimate_amount||'';
    details.decision_reason=[details.decision_reason,reason].filter(Boolean).join('\n');
  }
  if(action==='charge_causing'){
    details.insurance_covered=false;
    details.insurer_amount='';
    details.payment_responsibility='causing_team';
  }
  if(action==='charge_own'){
    details.insurance_covered=false;
    details.insurer_amount='';
    details.payment_responsibility='affected_team';
  }
  if(action==='assign') details.assigned_team_name=damageClaimTeamName(details.assigned_team_id);
  if(action==='reject'||action==='approve') details.decision_reason=[details.decision_reason,reason].filter(Boolean).join('\n');
  const now=new Date().toISOString();
  const expectedUpdatedAt=claim.updated_at;
  const history=[...(claim.history||[]),damageClaimHistoryEntry(transition.label,reason)];
  let result;
  try{
    result=await SUPABASE.client.from('zfc_vehicle_damage_claims')
      .update({status:transition.to,details,history,updated_at:now})
      .eq('id',claim.id).eq('updated_at',expectedUpdatedAt).select('*').single();
  }catch(error){
    console.error('Vehicle damage claim workflow update failed',error);
    showAccessNotice(`Bearbeitungsschritt konnte nicht gespeichert werden: ${error.message||error}`);
    return;
  }
  if(result.error){
    console.error('Vehicle damage claim workflow update failed',result.error);
    if(result.error.code==='PGRST116'){
      let latestData=null;
      let refreshError=null;
      try{
        const latest=await SUPABASE.client.from('zfc_vehicle_damage_claims').select('*').eq('id',claim.id).maybeSingle();
        if(latest.error) throw latest.error;
        latestData=latest.data;
        if(latestData) applyVehicleDamageClaimChange({eventType:'UPDATE',new:latestData});
      }catch(error){
        refreshError=error;
        console.error('Latest vehicle damage claim could not be loaded after a workflow conflict',error);
      }
      showAccessNotice(latestData
        ?'Die Schadenakte wurde parallel bearbeitet. Der Schritt wurde nicht angewendet; prüfe den aktuellen Status und versuche es erneut.'
        :refreshError
          ?`Die Schadenakte wurde parallel bearbeitet, aber der aktuelle Stand konnte nicht geladen werden: ${refreshError.message||refreshError}`
          :'Diese Schadenakte ist nicht mehr verfügbar.');
      return;
    }
    showAccessNotice(`Bearbeitungsschritt konnte nicht gespeichert werden: ${result.error.message}`);
    return;
  }
  const index=DB.vehicleDamageClaims.findIndex(item=>item.id===claim.id);
  DB.vehicleDamageClaims[index]=result.data;
  showAccessNotice(`Schadenakte aktualisiert: ${transition.label}.`);
  render();
}
function retryVehicleDamageClaims(){
  DAMAGE_CLAIMS.loaded=false; DAMAGE_CLAIMS.error='';
  if(ROUTE.page==='vehicle-damage-claims') render();
}
async function loadTeamPortalData(teamId=''){
  if(currentTier()<2||!SUPABASE.client) return;
  const requesterId=AUTH.profile?.id||AUTH.session?.user?.id;
  const jobs=[];
  if(!TEAM_PORTAL.loaded&&!TEAM_PORTAL.loading){
    TEAM_PORTAL.loading=true;
    TEAM_PORTAL.error='';
    jobs.push((async()=>{
      try{
        let result=await SUPABASE.client.from('zfc_team_portal_items').select('*').order('created_at',{ascending:false});
        if(result.error&&isExpiredJwtError(result.error)){
          await ensureFreshSupabaseSession();
          result=await SUPABASE.client.from('zfc_team_portal_items').select('*').order('created_at',{ascending:false});
        }
        if(result.error) throw result.error;
        if(requesterId&&(AUTH.profile?.id||AUTH.session?.user?.id)===requesterId){
          TEAM_PORTAL.items=result.data||[];
          TEAM_PORTAL.loaded=true;
        }
      }catch(error){
        if(requesterId&&(AUTH.profile?.id||AUTH.session?.user?.id)===requesterId){
          TEAM_PORTAL.error=`Teamportal-Daten konnten nicht geladen werden: ${error.message||error}`;
          console.error('Team portal load failed',error);
        }
      }finally{
        TEAM_PORTAL.loading=false;
      }
    })());
  }
  if(currentTier()>=3&&teamId&&TEAM_PORTAL.claimsForTeamId!==teamId&&!TEAM_PORTAL.claimsLoading){
    TEAM_PORTAL.claimsLoading=true;
    TEAM_PORTAL.claimsError='';
    TEAM_PORTAL.claimsForTeamId=teamId;
    jobs.push((async()=>{
      try{
        let result=await SUPABASE.client.rpc('zfc_team_portal_damage_claim_options',{p_team_id:teamId});
        if(result.error&&isExpiredJwtError(result.error)){
          await ensureFreshSupabaseSession();
          result=await SUPABASE.client.rpc('zfc_team_portal_damage_claim_options',{p_team_id:teamId});
        }
        if(result.error) throw result.error;
        if(requesterId&&(AUTH.profile?.id||AUTH.session?.user?.id)===requesterId&&TEAM_PORTAL.claimsForTeamId===teamId){
          TEAM_PORTAL.claimOptions=result.data||[];
        }
      }catch(error){
        if(requesterId&&(AUTH.profile?.id||AUTH.session?.user?.id)===requesterId&&TEAM_PORTAL.claimsForTeamId===teamId){
          TEAM_PORTAL.claimsError=`Schadenakten-Referenzen konnten nicht geladen werden: ${error.message||error}`;
          console.error('Team portal damage claim references load failed',error);
        }
      }finally{
        if(TEAM_PORTAL.claimsForTeamId===teamId) TEAM_PORTAL.claimsLoading=false;
      }
    })());
  }
  if(jobs.length){
    await Promise.all(jobs);
    if(['team-portals','team-portal','vehicle-damage-claims'].includes(ROUTE.page)) render();
  }
}
function retryTeamPortal(){
  TEAM_PORTAL.loaded=false;
  TEAM_PORTAL.error='';
  TEAM_PORTAL.claimsForTeamId='';
  TEAM_PORTAL.claimOptions=[];
  if(['team-portals','team-portal'].includes(ROUTE.page)) render();
}
function applyTeamPortalItemChange(payload){
  const row=payload.new||payload.old;
  if(!row?.id) return;
  const index=TEAM_PORTAL.items.findIndex(item=>item.id===row.id);
  if(currentTier()<3&&row.item_type==='insurance'){
    if(index>=0) TEAM_PORTAL.items.splice(index,1);
    return;
  }
  if(payload.eventType==='DELETE'){
    if(index>=0) TEAM_PORTAL.items.splice(index,1);
  }else if(index<0||Date.parse(row.updated_at||0)>=Date.parse(TEAM_PORTAL.items[index].updated_at||0)){
    if(index<0) TEAM_PORTAL.items.unshift(row);
    else TEAM_PORTAL.items[index]=row;
  }
  if(['team-portals','team-portal'].includes(ROUTE.page)) render();
}
function teamPortalStatusLabel(status){
  return ({draft:'Entwurf',requested:'Beantragt',active:'Aktiv dokumentiert',expired:'Abgelaufen',declined:'Abgelehnt',submitted:'Eingereicht',resolved:'Erledigt'})[status]||status||'—';
}
function teamPortalItemTitle(item){
  if(item.item_type==='insurance'){
    return TEAM_PORTAL_INSURANCE_TYPES.find(type=>type.id===item.data?.policy_type)?.title||item.title;
  }
  return item.title;
}
function teamPortalItemSummary(item){
  const data=item.data||{};
  if(item.item_type==='insurance'){
    const values=[data.contract_number&&`Vertrag ${data.contract_number}`,data.coverage_limit&&`Deckung ${data.coverage_limit} ${data.currency||'EUR'}`,data.effective_from&&`ab ${fmtDate(data.effective_from)}`];
    return values.filter(Boolean).join(' · ')||'Noch keine Vertragsdetails hinterlegt.';
  }
  if(item.item_type==='driver_contract') return [data.driver_name,data.role,data.effective_from&&`ab ${fmtDate(data.effective_from)}`].filter(Boolean).join(' · ')||'Fahrervertrag';
  if(item.item_type==='reserve_driver') return [data.driver_name,data.event,data.event_date&&fmtDate(data.event_date)].filter(Boolean).join(' · ')||'Ersatzfahrermeldung';
  return [data.category,data.due_date&&`Frist ${fmtDate(data.due_date)}`].filter(Boolean).join(' · ')||'Team-Anfrage';
}
function teamPortalClaimLabel(claimId){
  const claim=TEAM_PORTAL.claimOptions.find(item=>item.id===claimId);
  return claim?`${claim.claim_number} · ${claim.event_name||'Schadenfall'} · ${teamPortalStatusLabel(claim.status)}`:'Verknüpfte Schadenakte';
}
function pageTeamPortals(){
  if(currentTier()<2) return '<div class="panel"><h2>Zugriff nicht freigegeben</h2><p>Das Teamportal ist ab Tier 2 verfügbar.</p></div>';
  if(!TEAM_PORTAL.loaded&&!TEAM_PORTAL.loading&&!TEAM_PORTAL.error) loadTeamPortalData();
  if(TEAM_PORTAL.loading) return '<div class="pagehead"><div><div class="eyebrow">Tier 2+ · Teamservice</div><h1>Team<b>portal</b></h1></div></div><div class="panel">Teamportal-Daten werden geladen …</div>';
  if(TEAM_PORTAL.error) return `<div class="pagehead"><div><div class="eyebrow">Tier 2+ · Teamservice</div><h1>Team<b>portal</b></h1></div></div><div class="panel"><p class="case-document-error" role="alert">${esc(TEAM_PORTAL.error)}</p><button class="btn primary" onclick="retryTeamPortal()">Erneut laden</button></div>`;
  const portalItems=TEAM_PORTAL.items.filter(item=>currentTier()>=3||item.item_type!=='insurance');
  const cards=DB.teams.map(team=>{
    const items=portalItems.filter(item=>item.team_id===team.id);
    const policies=items.filter(item=>item.item_type==='insurance');
    const open=items.filter(item=>['draft','requested','submitted'].includes(item.status)).length;
    return `<button class="team-portal-card" style="--team-accent:${escAttr(team.color||'var(--gold)')}" onclick="go('team-portal',${escAttr(JSON.stringify(team.id))})">
      <span class="team-portal-card-top"><span class="team-portal-mark">${esc(teamInitials(team))}</span><span class="tag">${items.length} Einträge</span></span>
      <strong>${esc(team.name)}</strong><small>${esc(team.country||'Teamportal')}</small>
      <span class="team-portal-card-metrics">${currentTier()>=3?`<span>${policies.length} Versicherungen</span>`:''}<span>${open} offen</span></span>
      <span class="team-portal-card-open">Portal öffnen →</span>
    </button>`;
  }).join('');
  const insured=portalItems.filter(item=>item.item_type==='insurance'&&item.status==='active').length;
  const pending=portalItems.filter(item=>['draft','requested','submitted'].includes(item.status)).length;
  return `<div class="team-portal-page">
    <div class="pagehead"><div><div class="eyebrow">Tier 2+ · Teamservice &amp; Dokumentation</div><h1>Team<b>portal</b></h1><p>Fahrerverträge, Ersatzfahrer und Team-Anliegen zentral pro Team verwalten.${currentTier()>=3?' Versicherungsdaten sind nur für Tier 3 und Tier-3-Manager sichtbar.':''}</p></div><div class="actions"><button class="btn" onclick="retryTeamPortal()">Neu laden</button>${currentTier()>=3?`<button class="btn gold" onclick="downloadTeamPortalFormPdf(DB.teams[0]?.id||'','insurance')">Versicherungsformular PDF</button>`:''}</div></div>
    <div class="grid cols-${currentTier()>=3?'3':'2'} team-portal-stats"><div class="stat"><div class="n">${DB.teams.length}</div><div class="l">Teamportale</div></div>${currentTier()>=3?`<div class="stat green"><div class="n">${insured}</div><div class="l">Aktiv dokumentierte Policen</div></div>`:''}<div class="stat amber"><div class="n">${pending}</div><div class="l">Offene Einträge</div></div></div>
    ${currentTier()>=3?`<section class="panel team-portal-notice"><strong>Hinweis zu Versicherungsdokumenten</strong><p>Das Portal erfasst Vertragsdaten und erzeugt ausfüllbare Dokumentationsvorlagen. Es vermittelt keine Versicherung und ersetzt weder ein Angebot noch eine rechtsverbindliche Police oder Rechtsberatung. Einen Vertrag nur dann als aktiv dokumentieren, wenn die externe Bestätigung vorliegt.</p></section>`:''}
    <div class="team-portal-grid">${cards||'<div class="panel empty">Keine Teams angelegt.</div>'}</div>
  </div>`;
}
function teamPortalField(id,label,placeholder='',type='text',required=false){
  return `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" placeholder="${escAttr(placeholder)}" ${required?'required':''}></div>`;
}
function teamPortalSelect(id,label,options,emptyLabel='Bitte auswählen',required=false){
  return `<div class="field"><label for="${id}">${label}</label><select id="${id}" ${required?'required':''}><option value="">${emptyLabel}</option>${options}</select></div>`;
}
function pageTeamPortal(teamId){
  if(currentTier()<2) return '<div class="panel"><h2>Zugriff nicht freigegeben</h2><p>Das Teamportal ist ab Tier 2 verfügbar.</p></div>';
  if(!TEAM_PORTAL.loaded&&!TEAM_PORTAL.loading&&!TEAM_PORTAL.error||teamId&&TEAM_PORTAL.claimsForTeamId!==teamId&&!TEAM_PORTAL.claimsLoading) loadTeamPortalData(teamId||'');
  if(TEAM_PORTAL.loading||teamId&&TEAM_PORTAL.claimsLoading) return '<div class="pagehead"><div><div class="eyebrow">Tier 2+ · Teamportal</div><h1>Teamportal</h1></div></div><div class="panel">Teamdaten werden geladen …</div>';
  if(TEAM_PORTAL.error) return `<div class="panel"><p class="case-document-error" role="alert">${esc(TEAM_PORTAL.error)}</p><button class="btn primary" onclick="retryTeamPortal()">Erneut laden</button></div>`;
  const team=DB.teams.find(item=>item.id===teamId);
  if(!team) return `<div class="panel"><h2>Team nicht gefunden</h2><button class="btn" onclick="go('team-portals')">Zur Teamübersicht</button></div>`;
  const items=TEAM_PORTAL.items.filter(item=>item.team_id===team.id&&(currentTier()>=3||item.item_type!=='insurance'))
    .sort((a,b)=>new Date(b.updated_at||0)-new Date(a.updated_at||0));
  const contracts=currentTier()>=3?items.filter(item=>item.item_type==='insurance'):[];
  const drivers=DB.drivers.filter(driver=>driver.teamId===team.id);
  const linkedClaims=TEAM_PORTAL.claimOptions.map(claim=>`<option value="${escAttr(claim.id)}">${esc(claim.claim_number)} · ${esc(claim.event_name||'Schadenfall')} · ${esc(teamPortalStatusLabel(claim.status))}</option>`).join('');
  const typeOptions=TEAM_PORTAL_INSURANCE_TYPES.map(type=>`<option value="${type.id}">${esc(type.title)}</option>`).join('');
  const driverOptions=drivers.map(driver=>`<option value="${escAttr(driverName(driver))}">${esc(driverName(driver))}${driver.number?` (#${esc(driver.number)})`:''}</option>`).join('');
  const claimError=TEAM_PORTAL.claimsError?`<p class="case-document-error" role="alert">${esc(TEAM_PORTAL.claimsError)}</p>`:'';
  const itemCards=items.map(item=>{
    const claim=item.claim_id?`<span class="team-portal-related">Schadenakte: ${esc(teamPortalClaimLabel(item.claim_id))}</span>`:'';
    const statusActions=teamPortalNextStatuses(item).map(([status,label])=>`<button class="btn small" onclick="updateTeamPortalItemStatus(${escAttr(JSON.stringify(item.id))},${escAttr(JSON.stringify(status))})">${esc(label)}</button>`).join('');
    return `<article class="team-portal-record">
      <div class="team-portal-record-head"><div><span class="eyebrow">${esc(({insurance:'Versicherung',driver_contract:'Fahrervertrag',reserve_driver:'Ersatzfahrermeldung',support_request:'Team-Anliegen'})[item.item_type]||'Teamdokument')}</span><h3>${esc(teamPortalItemTitle(item))}</h3></div><span class="tag ${item.status==='active'?'decided':item.status==='declined'?'open':'invest'}">${esc(teamPortalStatusLabel(item.status))}</span></div>
      <p>${esc(teamPortalItemSummary(item))}</p>${claim}
      ${item.data?.notes||item.data?.details?`<div class="team-portal-record-notes">${esc(item.data.notes||item.data.details)}</div>`:''}
      <div class="team-portal-record-foot"><small>Aktualisiert ${fmtDateTime(item.updated_at)}</small><div class="actions">${statusActions}<button class="btn small gold" onclick="downloadTeamPortalFormPdf(${escAttr(JSON.stringify(team.id))},${escAttr(JSON.stringify(item.item_type))},${escAttr(JSON.stringify(item.id))})">PDF herunterladen</button></div></div>
    </article>`;
  }).join('');
  return `<div class="team-portal-page">
    <div class="pagehead"><div><div class="eyebrow">Tier 2+ · Teamportal / ${esc(team.country||'')}</div><h1><b>${esc(team.name)}</b></h1><p>Teamakte mit ${currentTier()>=3?'Policen, ':''}Fahrerverträgen, Ersatzfahrern und Serviceanfragen.</p></div><div class="actions"><button class="btn" onclick="go('team-portals')">← Alle Teams</button>${currentTier()>=3?`<button class="btn gold" onclick="downloadTeamPortalFormPdf(${escAttr(JSON.stringify(team.id))},'insurance')">Formular-PDFs</button>`:''}</div></div>
    <div class="grid cols-${currentTier()>=3?'4':'2'} team-portal-stats">${currentTier()>=3?`<div class="stat"><div class="n">${contracts.length}</div><div class="l">Versicherungsverträge</div></div><div class="stat green"><div class="n">${contracts.filter(item=>item.status==='active').length}</div><div class="l">Aktiv dokumentiert</div></div>`:''}<div class="stat"><div class="n">${drivers.length}</div><div class="l">Gemeldete Fahrer</div></div><div class="stat amber"><div class="n">${items.filter(item=>['draft','requested','submitted'].includes(item.status)).length}</div><div class="l">Offene Vorgänge</div></div></div>
    ${currentTier()>=3?`<section class="panel team-portal-notice"><strong>Dokumentation statt Versicherungsvermittlung</strong><p>Ein Eintrag mit Status „Aktiv dokumentiert“ setzt eine bereits extern bestätigte Police voraus. Die PDF-Ausgabe ist eine interne Vorlage bzw. Übersicht, kein Versicherungsvertrag oder Versicherungsnachweis.</p></section>`:''}
    ${claimError}
    <div class="team-portal-workspace">
      ${currentTier()>=3?`<section class="panel team-portal-editor"><div class="damage-section-heading"><div><span class="eyebrow">Versicherungsschutz</span><h2>Police hinterlegen</h2></div><span class="tag">6 Vertragsarten</span></div>
        <p>Wähle einen Versicherungstyp, erfasse die extern bestätigten Vertragsdaten und verknüpfe bei Bedarf eine passende Schadenakte.</p>
        <form onsubmit="event.preventDefault();saveTeamPortalItem(${escAttr(JSON.stringify(team.id))},'insurance')">
          <div class="grid cols-2">${teamPortalSelect('portal_policy_type','Versicherungsart',typeOptions,'Versicherungsart wählen',true)}${teamPortalSelect('portal_insurance_status','Dokumentationsstatus','<option value="requested">Beantragt / in Prüfung</option><option value="active">Extern bestätigt · aktiv dokumentieren</option><option value="expired">Abgelaufen</option><option value="declined">Abgelehnt</option>')}</div>
          <div class="grid cols-2">${teamPortalField('portal_contract_number','Externe Vertragsnummer','falls vorhanden')}${teamPortalField('portal_coverage_limit','Deckungssumme','Betrag','number')}${teamPortalField('portal_premium','Prämie','Betrag','number')}${teamPortalSelect('portal_currency','Währung','<option value="EUR">EUR</option><option value="CHF">CHF</option><option value="USD">USD</option><option value="GBP">GBP</option>')}</div>
          <div class="grid cols-2">${teamPortalField('portal_effective_from','Gültig ab','','date')}${teamPortalField('portal_effective_to','Gültig bis','','date')}</div>
          ${teamPortalSelect('portal_claim_id','Mit Schadenmeldung verknüpfen',linkedClaims,'Keine Verknüpfung')}
          <div class="field"><label for="portal_insurance_notes">Anmerkungen / externer Ansprechpartner</label><textarea id="portal_insurance_notes" rows="3" placeholder="Versicherer, Ansprechpartner, Selbstbehalt oder offene Punkte"></textarea></div>
          <label class="checkline team-portal-confirm"><input id="portal_insurance_confirmed" type="checkbox"> Ich bestätige, dass ein als aktiv dokumentierter Vertrag extern abgeschlossen und bestätigt ist.</label>
          <div class="actions"><button class="btn primary" type="submit">Vertrag im Teamportal hinterlegen</button><button class="btn" type="button" onclick="downloadTeamPortalFormPdf(${escAttr(JSON.stringify(team.id))},'insurance')">Leeres Formular-PDF</button></div>
        </form>
      </section>`:''}
      <section class="panel team-portal-editor"><div class="damage-section-heading"><div><span class="eyebrow">Fahrerunterlagen</span><h2>Fahrervertrag hinterlegen</h2></div></div>
        <form onsubmit="event.preventDefault();saveTeamPortalItem(${escAttr(JSON.stringify(team.id))},'driver_contract')">
          <div class="grid cols-2">${teamPortalSelect('portal_driver_name','Fahrer',driverOptions,'Fahrer auswählen')}${teamPortalField('portal_driver_role','Rolle / Vertragsart','Stammfahrer, Coach, …')}</div>
          <div class="grid cols-2">${teamPortalField('portal_driver_from','Vertragsbeginn','','date')}${teamPortalField('portal_driver_to','Vertragsende','','date')}</div>
          <div class="field"><label for="portal_driver_notes">Vereinbarungen / Notizen</label><textarea id="portal_driver_notes" rows="3" placeholder="Pflichten, Laufzeit, Kontakt und offene Unterschriften"></textarea></div>
          <div class="actions"><button class="btn primary" type="submit">Fahrervertrag speichern</button><button class="btn" type="button" onclick="downloadTeamPortalFormPdf(${escAttr(JSON.stringify(team.id))},'driver_contract')">Leeres Formular-PDF</button></div>
        </form>
      </section>
      <section class="panel team-portal-editor"><div class="damage-section-heading"><div><span class="eyebrow">Einsatzplanung</span><h2>Ersatzfahrer melden</h2></div></div>
        <form onsubmit="event.preventDefault();saveTeamPortalItem(${escAttr(JSON.stringify(team.id))},'reserve_driver')">
          <div class="grid cols-2">${teamPortalField('portal_reserve_name','Ersatzfahrer / Kontakt','Name', 'text',true)}${teamPortalField('portal_reserve_replaces','Ersetzt Fahrer','Name')}</div>
          <div class="grid cols-2">${teamPortalField('portal_reserve_event','Event / Session','Event / Rennen')}${teamPortalField('portal_reserve_date','Einsatztag','','date')}</div>
          <div class="field"><label for="portal_reserve_reason">Grund / Verfügbarkeit</label><textarea id="portal_reserve_reason" rows="3" placeholder="Grund der Meldung und Erreichbarkeit"></textarea></div>
          <div class="actions"><button class="btn primary" type="submit">Ersatzfahrermeldung speichern</button><button class="btn" type="button" onclick="downloadTeamPortalFormPdf(${escAttr(JSON.stringify(team.id))},'reserve_driver')">Formular-PDF</button></div>
        </form>
      </section>
      <section class="panel team-portal-editor"><div class="damage-section-heading"><div><span class="eyebrow">Teamservice</span><h2>Anfrage / Unterlage</h2></div></div>
        <form onsubmit="event.preventDefault();saveTeamPortalItem(${escAttr(JSON.stringify(team.id))},'support_request')">
          <div class="grid cols-2">${teamPortalSelect('portal_request_category','Bereich','<option>Fahrerwechsel</option><option>Lizenz / Registrierung</option><option>Rennanmeldung</option><option>Technik / Equipment</option><option>Abrechnung</option><option>Sonstiges</option>')}${teamPortalField('portal_request_due','Gewünschte Frist','','date')}</div>
          ${teamPortalField('portal_request_title','Betreff','Kurzer Titel','text',true)}
          <div class="field"><label for="portal_request_details">Beschreibung / benötigte Unterlage</label><textarea id="portal_request_details" rows="3" placeholder="Anliegen, Frist und benötigte Unterstützung"></textarea></div>
          <div class="actions"><button class="btn primary" type="submit">Anfrage dokumentieren</button><button class="btn" type="button" onclick="downloadTeamPortalFormPdf(${escAttr(JSON.stringify(team.id))},'support_request')">Anfrageformular-PDF</button></div>
        </form>
      </section>
    </div>
    <section class="panel team-portal-records"><div class="damage-section-heading"><div><span class="eyebrow">Teamakte</span><h2>Hinterlegte Verträge &amp; Vorgänge</h2></div><span class="tag">${items.length} Einträge</span></div><div class="team-portal-record-list">${itemCards||'<div class="empty">Für dieses Team sind noch keine Verträge oder Vorgänge hinterlegt.</div>'}</div></section>
  </div>`;
}
async function saveTeamPortalItem(teamId,itemType){
  if(currentTier()<2||!SUPABASE.client){ showAccessNotice('Teamportal-Einträge können nur ab Tier 2 mit aktiver Supabase-Verbindung gespeichert werden.'); return; }
  if(itemType==='insurance'&&currentTier()<3){ showAccessNotice('Versicherungsdaten dürfen nur durch Tier 3 und Tier-3-Manager bearbeitet werden.'); return; }
  const team=DB.teams.find(item=>item.id===teamId);
  if(!team){ showAccessNotice('Das ausgewählte Team ist nicht mehr verfügbar.'); return; }
  const value=id=>document.getElementById(id)?.value.trim()||'';
  let title='',status='submitted',claimId=null,data={};
  if(itemType==='insurance'){
    const policyType=value('portal_policy_type');
    const policy=TEAM_PORTAL_INSURANCE_TYPES.find(type=>type.id===policyType);
    if(!policy){ showAccessNotice('Bitte eine der sechs Versicherungsarten auswählen.'); return; }
    title=policy.title;
    status=value('portal_insurance_status')||'requested';
    if(status==='active'&&(!document.getElementById('portal_insurance_confirmed')?.checked||!value('portal_contract_number'))){
      showAccessNotice('Für den Status „Aktiv dokumentiert“ müssen die externe Vertragsnummer und die Bestätigung eines extern abgeschlossenen Vertrags vorliegen.');
      return;
    }
    claimId=value('portal_claim_id')||null;
    data={policy_type:policyType,contract_number:value('portal_contract_number'),coverage_limit:value('portal_coverage_limit'),premium:value('portal_premium'),currency:value('portal_currency')||'EUR',effective_from:value('portal_effective_from'),effective_to:value('portal_effective_to'),notes:value('portal_insurance_notes'),external_confirmation:status==='active'};
  }else if(itemType==='driver_contract'){
    data={driver_name:value('portal_driver_name'),role:value('portal_driver_role'),effective_from:value('portal_driver_from'),effective_to:value('portal_driver_to'),notes:value('portal_driver_notes'),contract_signed:false};
    title=data.driver_name?`Fahrervertrag · ${data.driver_name}`:'Fahrervertrag';
    status='draft';
  }else if(itemType==='reserve_driver'){
    data={driver_name:value('portal_reserve_name'),replaces_driver:value('portal_reserve_replaces'),event:value('portal_reserve_event'),event_date:value('portal_reserve_date'),notes:value('portal_reserve_reason')};
    if(!data.driver_name){ showAccessNotice('Bitte den Ersatzfahrer bzw. Kontakt eintragen.'); return; }
    title=`Ersatzfahrermeldung · ${data.driver_name}`;
  }else if(itemType==='support_request'){
    data={category:value('portal_request_category'),due_date:value('portal_request_due'),details:value('portal_request_details')};
    title=value('portal_request_title');
    if(!title){ showAccessNotice('Bitte einen Betreff für die Anfrage angeben.'); return; }
  }else{
    showAccessNotice('Dieser Teamportal-Eintragstyp ist nicht verfügbar.');
    return;
  }
  let result;
  try{
    result=await SUPABASE.client.from('zfc_team_portal_items').insert({team_id:teamId,item_type:itemType,title,status,claim_id:claimId,data}).select('*').single();
  }catch(error){
    console.error('Team portal item save failed',error);
    showAccessNotice(`Teamportal-Eintrag konnte nicht gespeichert werden: ${error.message||error}`);
    return;
  }
  if(result.error){
    console.error('Team portal item save failed',result.error);
    showAccessNotice(`Teamportal-Eintrag konnte nicht gespeichert werden: ${result.error.message}`);
    return;
  }
  applyTeamPortalItemChange({eventType:'INSERT',new:result.data});
  showAccessNotice('Eintrag wurde im Teamportal gespeichert.');
  render();
}
function teamPortalNextStatuses(item){
  if(item.item_type==='insurance'){
    if(currentTier()<3) return [];
    if(item.status==='requested') return [['active','Als extern bestätigt aktiv dokumentieren'],['declined','Als abgelehnt markieren']];
    if(item.status==='active') return [['expired','Als abgelaufen markieren']];
    if(['expired','declined'].includes(item.status)) return [['requested','Erneut beantragen']];
  }
  if(item.item_type==='driver_contract'){
    if(item.status==='draft') return [['submitted','Zur Unterschrift vorlegen'],['active','Als unterzeichnet dokumentieren']];
    if(item.status==='submitted') return [['active','Als unterzeichnet dokumentieren']];
    if(item.status==='active') return [['expired','Als beendet markieren']];
  }
  if(['reserve_driver','support_request'].includes(item.item_type)&&item.status==='submitted') return [['resolved','Als erledigt markieren']];
  return [];
}
async function updateTeamPortalItemStatus(itemId,status){
  if(currentTier()<2||!SUPABASE.client){ showAccessNotice('Teamportal-Einträge können nur ab Tier 2 geändert werden.'); return; }
  const item=TEAM_PORTAL.items.find(record=>record.id===itemId);
  if(item?.item_type==='insurance'&&currentTier()<3){ showAccessNotice('Versicherungsdaten dürfen nur durch Tier 3 und Tier-3-Manager bearbeitet werden.'); return; }
  if(!item||!teamPortalNextStatuses(item).some(([next])=>next===status)){ showAccessNotice('Dieser Statuswechsel ist für den Eintrag nicht vorgesehen.'); return; }
  if(item.item_type==='insurance'&&status==='active'){
    if(!item.data?.contract_number){ showAccessNotice('Für eine aktive Police muss zuerst die externe Vertragsnummer hinterlegt werden.'); return; }
    if(!window.confirm('Bestätigst du, dass der externe Versicherungsvertrag abgeschlossen und bestätigt wurde?')) return;
  }
  if(item.item_type==='driver_contract'&&status==='active'&&!window.confirm('Bestätigst du, dass der Fahrervertrag von den zuständigen Parteien unterzeichnet wurde?')) return;
  const updatePayload={status};
  if(item.item_type==='insurance'&&status==='active') updatePayload.data={...item.data,external_confirmation:true};
  if(item.item_type==='driver_contract'&&status==='active') updatePayload.data={...item.data,contract_signed:true};
  let result;
  try{
    result=await SUPABASE.client.from('zfc_team_portal_items').update(updatePayload).eq('id',itemId).select('*').single();
  }catch(error){
    console.error('Team portal status update failed',error);
    showAccessNotice(`Status konnte nicht gespeichert werden: ${error.message||error}`);
    return;
  }
  if(result.error){
    console.error('Team portal status update failed',result.error);
    showAccessNotice(`Status konnte nicht gespeichert werden: ${result.error.message}`);
    return;
  }
  applyTeamPortalItemChange({eventType:'UPDATE',new:result.data});
}
function downloadTeamPortalFormPdf(teamId,itemType,itemId=''){
  if(currentTier()<2){ showAccessNotice('Teamportal-PDFs sind ab Tier 2 verfügbar.'); return; }
  if(itemType==='insurance'&&currentTier()<3){ showAccessNotice('Versicherungsunterlagen sind nur für Tier 3 und Tier-3-Manager verfügbar.'); return; }
  if(!window.jspdf?.jsPDF){ showAccessNotice('PDF-Engine nicht verfügbar. Bitte Seite neu laden.'); return; }
  const team=DB.teams.find(item=>item.id===teamId);
  if(!team){ showAccessNotice('Team nicht gefunden.'); return; }
  const item=itemId?TEAM_PORTAL.items.find(record=>record.id===itemId):null;
  if(itemId&&(!item||item.team_id!==teamId||item.item_type!==itemType)){ showAccessNotice('Das Teamportal-Dokument ist nicht verfügbar.'); return; }
  if(!['insurance','driver_contract','reserve_driver','support_request'].includes(itemType)){ showAccessNotice('Dieser Formular-Typ ist nicht verfügbar.'); return; }
  const data=item?.data||{};
  const labels={
    insurance:[['Versicherungsart',TEAM_PORTAL_INSURANCE_TYPES.find(type=>type.id===data.policy_type)?.title||''],['Externe Vertragsnummer',data.contract_number],['Dokumentationsstatus',teamPortalStatusLabel(item?.status)],['Deckungssumme',data.coverage_limit&&`${data.coverage_limit} ${data.currency||'EUR'}`],['Prämie',data.premium&&`${data.premium} ${data.currency||'EUR'}`],['Gültig ab',data.effective_from],['Gültig bis',data.effective_to],['Verknüpfte Schadenakte',item?.claim_id?teamPortalClaimLabel(item.claim_id):''],['Anmerkungen',data.notes]],
    driver_contract:[['Fahrer',data.driver_name],['Rolle / Vertragsart',data.role],['Vertragsbeginn',data.effective_from],['Vertragsende',data.effective_to],['Vereinbarungen',data.notes]],
    reserve_driver:[['Ersatzfahrer',data.driver_name],['Ersetzt Fahrer',data.replaces_driver],['Event / Session',data.event],['Einsatztag',data.event_date],['Grund / Verfügbarkeit',data.notes]],
    support_request:[['Bereich',data.category],['Betreff',item?.title],['Gewünschte Frist',data.due_date],['Beschreibung',data.details]]
  };
  const titles={insurance:'Versicherungsformular',driver_contract:'Fahrervertrag',reserve_driver:'Ersatzfahrermeldung',support_request:'Team-Anfrage'};
  const fields={
    insurance:['Versicherungsart','Externe Vertragsnummer','Versicherer / Ansprechpartner','Deckungssumme und Währung','Prämie und Zahlungsintervall','Beginn und Ende der Laufzeit','Verknüpfte Schadenakte','Selbstbehalt / Ausschlüsse','Anmerkungen'],
    driver_contract:['Fahrer und Team','Rolle / Vertragsart','Beginn und Ende der Laufzeit','Pflichten und Vereinbarungen','Kontakt / Notfallkontakt','Unterschrift Fahrer','Unterschrift Team'],
    reserve_driver:['Ersatzfahrer / Kontakt','Ersetzt Fahrer','Event / Session','Einsatztag','Grund der Meldung','Verfügbarkeit / Kontakt','Freigabe / Rückmeldung'],
    support_request:['Bereich / Betreff','Antragsteller / Kontakt','Beschreibung des Anliegens','Benötigte Unterlagen','Gewünschte Frist','Bearbeitungsnotiz']
  };
  const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const left=18,right=192,bottom=270;
  let y=28;
  const header=()=>{
    pdf.setFont('helvetica','bold');pdf.setFontSize(8);pdf.setTextColor(200,16,46);
    pdf.text('ZFC RACING · TEAMPORTAL',left,16);
    pdf.setFont('helvetica','normal');pdf.setTextColor(100,100,100);
    pdf.text(team.name,right,16,{align:'right'});
    pdf.setDrawColor(218,218,218);pdf.line(left,20,right,20);
  };
  const writeField=(label,value='')=>{
    const lines=pdf.splitTextToSize(value||'________________________________________________________________________________',165);
    if(y+9>bottom){pdf.addPage();header();y=28;}
    pdf.setFont('helvetica','bold');pdf.setFontSize(9);pdf.setTextColor(55,55,55);pdf.text(label,left,y);y+=5;
    pdf.setFont('helvetica','normal');pdf.setFontSize(10);pdf.setTextColor(35,35,35);
    for(const line of lines){
      if(y+5>bottom){pdf.addPage();header();y=28;}
      pdf.text(line,left,y);y+=5;
    }
    y+=4;
  };
  header();
  pdf.setFont('helvetica','bold');pdf.setFontSize(17);pdf.setTextColor(25,25,25);
  pdf.text(titles[itemType]||'Teamformular',left,y);y+=9;
  pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(90,90,90);
  pdf.text(item?`Dokumentation · ${teamPortalStatusLabel(item.status)} · ${fmtDateTime(item.updated_at)}`:'Ausfüllbare Vorlage · nicht rechtsverbindlich',left,y);y+=10;
  pdf.setFont('helvetica','bold');pdf.setFontSize(11);pdf.setTextColor(163,131,27);pdf.text(`Team: ${team.name}`,left,y);y+=9;
  const recordFields=labels[itemType];
  if(item&&recordFields){
    recordFields.forEach(([label,value])=>writeField(label,value||''));
  }else{
    (fields[itemType]||fields.support_request).forEach(label=>writeField(label));
  }
  if(itemType==='insurance'||itemType==='driver_contract'){
    writeField('Ort / Datum');
    writeField('Unterschrift Team / zeichnungsberechtigte Person');
    writeField('Unterschrift Fahrer / Versicherungsnehmer');
  }
  if(itemType==='insurance'||itemType==='driver_contract'){
    pdf.setFont('helvetica','italic');pdf.setFontSize(8);pdf.setTextColor(130,70,70);
    const disclaimer=pdf.splitTextToSize('Nur interne Dokumentations- und Ausfüllhilfe. Keine Versicherungsvermittlung, Police, verbindliche Deckungszusage oder Rechtsberatung. Rechtsverbindliche Vereinbarungen sind separat durch die zuständigen Parteien abzuschließen.',170);
    if(y+disclaimer.length*4>bottom){pdf.addPage();header();y=28;}
    pdf.text(disclaimer,left,y);
  }
  const pages=pdf.getNumberOfPages();
  for(let page=1;page<=pages;page++){
    pdf.setPage(page);pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(120,120,120);
    pdf.text(`${team.name} · Teamportal`,left,286);pdf.text(`Seite ${page} / ${pages}`,right,286,{align:'right'});
  }
  pdf.save(`${team.name.replace(/[^a-z0-9_-]+/gi,'-')}-${itemType}${itemId?'-dokument':''}.pdf`);
}
function downloadVehicleDamageClaimPdf(id){
  if(currentTier()<3){ showAccessNotice('Der Download dieser vertraulichen Schadenakte ist Tier 3 vorbehalten.'); return; }
  const claim=DB.vehicleDamageClaims.find(item=>item.id===id);
  if(!claim){ showAccessNotice('Schadenakte nicht gefunden.'); return; }
  if(!window.jspdf?.jsPDF){ showAccessNotice('PDF-Engine nicht verfügbar. Bitte Seite neu laden.'); return; }
  const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const left=18,right=192,bottom=272;
  let y=28;
  const header=()=>{
    pdf.setFont('helvetica','bold');pdf.setFontSize(8);pdf.setTextColor(200,16,46);
    pdf.text('ZFC RACING · STEWARDS OFFICE',left,16);
    pdf.setFont('helvetica','normal');pdf.setTextColor(100,100,100);
    pdf.text(`SCHADENAKTE · ${claim.claim_number||claim.id}`,right,16,{align:'right'});
    pdf.setDrawColor(218,218,218);pdf.line(left,20,right,20);
  };
  header();
  const section=title=>{
    if(y>bottom-14){pdf.addPage();header();y=28;}
    pdf.setFont('helvetica','bold');pdf.setFontSize(11);pdf.setTextColor(163,131,27);
    pdf.text(title,left,y);y+=7;
  };
  const field=(label,value)=>{
    const text=String(value||'—');
    pdf.setFont('helvetica','bold');pdf.setFontSize(8.5);pdf.setTextColor(65,65,65);
    const labels=pdf.splitTextToSize(`${label}:`,48);
    pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(30,30,30);
    const values=pdf.splitTextToSize(text,126);
    const lines=Math.max(labels.length,values.length);
    if(y+lines*4.4>bottom){pdf.addPage();header();y=28;}
    for(let i=0;i<lines;i++){
      pdf.setFont('helvetica','bold');pdf.setFontSize(8.5);pdf.setTextColor(65,65,65);
      if(labels[i]) pdf.text(labels[i],left,y);
      pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(30,30,30);
      if(values[i]) pdf.text(values[i],left+49,y);
      y+=4.4;
    }
    y+=1.2;
  };
  const details=claim.details||{};
  pdf.setFont('helvetica','bold');pdf.setFontSize(19);pdf.setTextColor(25,25,25);
  pdf.text('Schadenmeldung & Versicherungsakte',left,y);y+=9;
  pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(80,80,80);
  pdf.text(`Status: ${damageClaimStatusLabel(claim.status)} · Erstellt: ${fmtDateTime(claim.created_at)} · Aktualisiert: ${fmtDateTime(claim.updated_at)}`,left,y);y+=9;
  section('Vorfall & Beteiligte');
  const reportFields=[
    ['Datum',details.incident_date],['Event / Grand Prix',details.event],['Session',details.session],['Strecke / Ort',details.location],
    ['Zeitpunkt / Runde',details.time_or_lap],['Meldung aufgenommen von',details.reporter_name],['Fahrzeugnummer',details.vehicle_number],
    ['Fahrzeug / Modell',details.vehicle_model],['Fahrzeugeigentümer',details.vehicle_owner],['Fahrer / Beteiligte',details.driver_name],
    ['Verursachendes Team',damageClaimTeamName(details.causing_team_id)],['Geschädigtes / eigenes Team',damageClaimTeamName(details.affected_team_id)],
    ['Zugewiesenes Schadenersatz-Team',damageClaimTeamName(details.assigned_team_id)],['Sachverhalt',details.circumstances],
    ['Beschädigungen und Folgen',details.damage_description],['Auswirkung auf Event / Betrieb',details.impact_on_event],['Nachweise / Belegreferenzen',details.evidence]
  ];
  reportFields.forEach(([label,value])=>field(label,value));
  section('Kostenvoranschlag, Rechnung & Versicherung');
  [
    ['Werkstatt / Anbieter',details.repair_shop],['Kostenvoranschlag',details.estimate_amount?damageClaimMoney(details.estimate_amount,details.currency):''],
    ['Rechnungsnummer',details.invoice_number],['Rechnungsdatum',details.invoice_date],
    ['Rechnungsbetrag',details.invoice_amount?damageClaimMoney(details.invoice_amount,details.currency):''],
    ['Zahlungsziel',details.payment_due],['Rechnungspositionen',details.invoice_items],['ZFC-Care-Referenz',details.insurer_reference],
    ['Versicherungsübernahme',details.insurance_covered?`Ja · ${damageClaimMoney(details.insurer_amount||details.invoice_amount||details.estimate_amount,details.currency)}`:'Nein / nicht festgelegt'],
    ['Kostenträger',damageClaimPaymentSummary(claim)],['Prüf- / Entscheidungsbegründung',details.decision_reason],
    ['Externer Finanzhinweis','Diese Akte veranlasst keine Buchung. Team- oder Ligazahlungen werden außerhalb des ZFC Stewards Office abgewickelt.']
  ].forEach(([label,value])=>field(label,value));
  if(Array.isArray(claim.history)&&claim.history.length){
    section('Bearbeitungs- und Entscheidungsverlauf');
    claim.history.forEach(item=>field(`${fmtDateTime(item.ts)} · ${item.action||'Aktion'} · ${item.actorName||'—'} (Tier ${item.actorTier||'—'})`,item.reason));
  }
  const pages=pdf.getNumberOfPages();
  for(let page=1;page<=pages;page++){
    pdf.setPage(page);pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(120,120,120);
    pdf.text(`${claim.claim_number||claim.id} · vertrauliche Schadenakte`,left,286);
    pdf.text(`Seite ${page} / ${pages}`,right,286,{align:'right'});
  }
  pdf.save(`${claim.claim_number||'ZFC-Schadenakte'}-akte-abrechnung.pdf`);
}

async function requestCaseProcess(event,caseId){
  event.preventDefault();
  const c=DB.cases.find(item=>item.id===caseId);
  const processCode=document.getElementById('caseProcessCode')?.value||'';
  const reason=document.getElementById('caseProcessReason')?.value.trim()||'';
  const process=findProcess(processCode);
  if(!c||!process||currentTier()<1||!reason){ showAccessNotice('Bitte einen gültigen Vorgang und eine Begründung angeben.'); return; }
  if(documentCaseProcessCodes(c).includes(processCode)||DB.caseProcessRequests.some(item=>item.case_id===c.id&&item.process_code===processCode&&item.status==='Tier-3-Prüfung ausstehend')||(c.processLinkRequests||[]).some(item=>item.processCode===processCode&&item.status==='Tier-3-Prüfung ausstehend')){
    showAccessNotice('Dieser Vorgang ist bereits aktiv oder wartet schon auf Prüfung.'); return;
  }
  if(c.archiveWorkflow?.status==='submitted'||c.archiveWorkflow?.status==='archived'||['Archiviert','Entschieden'].includes(c.status)){
    showAccessNotice('Zu einer abgeschlossenen Akte kann kein weiterer Vorgang hinzugefügt werden.'); return;
  }
  const previous=JSON.parse(JSON.stringify(c));
  const actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const createdAt=Date.now();
  if(currentTier()===3){
    c.activeProcessCodes=[...new Set([...(c.activeProcessCodes||[]),...(c.processCode?[c.processCode]:[]),processCode])];
    c.activeProcessHistory=[...(c.activeProcessHistory||[]),{id:uid(),processCode,actorId,actorTier:3,actorName:AUTH.profile?.display_name||'',ts:createdAt,action:'linked'}];
  }else{
    if(!SUPABASE.client){ showAccessNotice('Zum Senden einer Prozessanfrage ist eine sichere Supabase-Verbindung erforderlich.'); return; }
    const inserted=await SUPABASE.client.from('zfc_case_process_requests').insert({
      case_id:c.id,process_code:processCode,process_title:process.title,reason,
      requested_by:actorId,requested_by_name:AUTH.profile?.display_name||AUTH.profile?.email||'',
      requested_tier:currentTier(),status:'Tier-3-Prüfung ausstehend'
    }).select('*').single();
    if(inserted.error){ console.error('Case process request failed',inserted.error); showAccessNotice(`Prozessanfrage konnte nicht gesendet werden: ${inserted.error.message}`); return; }
    DB.caseProcessRequests.unshift(inserted.data);
    showAccessNotice(`Prozessanfrage für ${process.title} wurde an Tier 3 gesendet.`);
    render();
    return;
  }
  c.history=[...(c.history||[]),{ts:createdAt,actorId,actorTier:currentTier(),text:currentTier()===3?`Vorgang ${processCode} durch Tier 3 angelegt.`:`Vorgang ${processCode} zur Tier-3-Prüfung vorgelegt.`}];
  c.updatedAt=createdAt;
  addCaseActivity(c,currentTier()===3?`Vorgang ${processCode} durch Tier 3 angelegt.`:`Vorgang ${processCode} zur Tier-3-Prüfung vorgelegt.`);
  await persistCaseMutation(c,previous,'Vorgang konnte nicht gespeichert werden.');
}

async function reviewManagedCaseProcessRequest(caseId,requestId,approve){
  if(currentTier()<3||!SUPABASE.client){ showAccessNotice('Nur Tier 3 kann Prozessanfragen prüfen.'); return; }
  const c=DB.cases.find(item=>item.id===caseId);
  const request=DB.caseProcessRequests.find(item=>item.id===requestId&&item.case_id===caseId);
  if(!c||!request||request.status!=='Tier-3-Prüfung ausstehend'){ showAccessNotice('Diese Prozessanfrage ist nicht mehr offen.'); return; }
  if(approve&&documentCaseProcessCodes(c).includes(request.process_code)){ showAccessNotice('Der Prozess ist bereits in dieser Akte aktiv.'); return; }
  const note=window.prompt(approve?'Prüfvermerk zur Freigabe:':'Begründung für die Ablehnung:','');
  if(note===null) return;
  if(!note.trim()){ showAccessNotice('Bitte einen Prüfvermerk oder eine Ablehnungsbegründung eintragen.'); return; }
  if(approve){
    const previous=JSON.parse(JSON.stringify(c)),now=Date.now(),actorId=AUTH.profile?.id||'';
    c.activeProcessCodes=[...new Set([...(c.activeProcessCodes||[]),...(c.processCode?[c.processCode]:[]),request.process_code])];
    c.activeProcessHistory=[...(c.activeProcessHistory||[]),{id:uid(),processCode:request.process_code,actorId,actorTier:3,actorName:AUTH.profile?.display_name||'',ts:now,action:'linked'}];
    c.history=[...(c.history||[]),{ts:now,actorId,actorTier:3,text:`Tier 3 hat Prozess ${request.process_code} freigegeben: ${note.trim()}`}];
    c.updatedAt=now;
    addCaseActivity(c,`Tier 3 hat Prozess ${request.process_code} freigegeben.`);
    const saved=await persistCaseMutation(c,previous,'Prozesszuordnung konnte nicht gespeichert werden.');
    if(!saved) return;
  }
  const result=await SUPABASE.client.from('zfc_case_process_requests').update({
    status:approve?'Freigegeben':'Abgelehnt',reviewed_by:AUTH.profile.id,
    reviewed_by_name:AUTH.profile.display_name||AUTH.profile.email||'',review_note:note.trim(),
    reviewed_at:new Date().toISOString()
  }).eq('id',request.id).eq('status','Tier-3-Prüfung ausstehend').select('*').single();
  if(result.error){ console.error('Case process request review failed',result.error); showAccessNotice(`Prüfvermerk konnte nicht gespeichert werden: ${result.error.message}`); return; }
  Object.assign(request,result.data);
  showAccessNotice(approve?'Prozessanfrage freigegeben und der Akte zugeordnet.':'Prozessanfrage abgelehnt und dokumentiert.');
  render();
}

async function reviewCaseProcessLink(caseId,requestId,approve){
  if(currentTier()<3){ showAccessNotice('Nur Tier 3 darf Vorgangszuordnungen bestätigen oder ablehnen.'); return; }
  const c=DB.cases.find(item=>item.id===caseId);
  const request=c?.processLinkRequests?.find(item=>item.id===requestId);
  if(!c||!request||request.status!=='Tier-3-Prüfung ausstehend'){ showAccessNotice('Diese Vorgangsanfrage ist nicht mehr offen.'); return; }
  if(approve&&documentCaseProcessCodes(c).includes(request.processCode)){
    showAccessNotice('Der Vorgang ist inzwischen bereits aktiv. Bitte die Anfrage nicht doppelt bestätigen.'); return;
  }
  const reason=window.prompt(approve?'Prüfvermerk zur Bestätigung:':'Begründung für die Ablehnung:','');
  if(reason===null) return;
  if(!reason.trim()){ showAccessNotice('Bitte einen Prüfvermerk oder eine Ablehnungsbegründung eintragen.'); return; }
  const previous=JSON.parse(JSON.stringify(c));
  const now=Date.now(), actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  request.status=approve?'Freigegeben':'Abgelehnt';
  request.reviewedAt=now; request.reviewedById=actorId;
  request.reviewedByName=AUTH.profile?.display_name||AUTH.profile?.email||'';
  request.reviewedByTier=3;
  request.reviewReason=reason.trim();
  if(approve){
    c.activeProcessCodes=[...new Set([...(c.activeProcessCodes||[]),...(c.processCode?[c.processCode]:[]),request.processCode])];
    c.activeProcessHistory=[...(c.activeProcessHistory||[]),{id:uid(),processCode:request.processCode,actorId,actorTier:3,actorName:AUTH.profile?.display_name||'',ts:now,action:'linked'}];
  }
  c.history=[...(c.history||[]),{ts:now,actorId,actorTier:3,text:`Tier 3 hat Vorgang ${request.processCode} ${approve?'bestätigt':'abgelehnt'}: ${reason.trim()}`}];
  c.updatedAt=now;
  addCaseActivity(c,`Tier 3 hat Vorgang ${request.processCode} ${approve?'bestätigt':'abgelehnt'}.`);
  await persistCaseMutation(c,previous,'Prüfentscheidung konnte nicht gespeichert werden.');
}

async function persistCaseMutation(caseRecord,previous,errorLabel){
  try{
    await persist.cases();
    if(SUPABASE.lastSyncError) throw SUPABASE.lastSyncError;
    render();
    return true;
  }catch(error){
    const index=DB.cases.findIndex(item=>item.id===caseRecord.id);
    if(index>=0) DB.cases[index]=previous;
    saveKey(KEYS.cases,DB.cases);
    console.error(errorLabel,error);
    showAccessNotice(`${errorLabel} ${error?.message||'Bitte Verbindung und Berechtigungen prüfen.'}`);
    return false;
  }
}
async function closeCaseAndSendToArchive(caseId){
  if(currentTier()<2){ showAccessNotice('Akten können nur von Tier 2 oder Tier 3 zur Archivierung eingereicht werden.'); return; }
  if(SUPABASE.client){
    let latest;
    try{
      latest=await SUPABASE.client.from('zfc_app_state').select('state').eq('id',1).maybeSingle();
    }catch(error){
      showAccessNotice(`Der aktuelle Aktenstatus konnte vor der Einreichung nicht geprüft werden. ${error?.message||'Bitte Verbindung prüfen und erneut versuchen.'}`);
      return;
    }
    if(latest.error){
      showAccessNotice(`Der aktuelle Aktenstatus konnte vor der Einreichung nicht geprüft werden. ${latest.error.message||'Bitte Verbindung prüfen und erneut versuchen.'}`);
      return;
    }
    const remoteCase=latest.data?.state?.cases?.find(item=>item.id===caseId);
    if(!remoteCase){ showAccessNotice('Die Akte wurde in der gemeinsamen Datenbank nicht gefunden. Bitte die Aktenliste aktualisieren.'); return; }
    if(caseIsInArchive(remoteCase)){
      applyRemoteState(latest.data.state);
      SUPABASE.baseState=cloneState(latest.data.state);
      go('archive',caseId);
      return;
    }
  }
  const c=DB.cases.find(item=>item.id===caseId);
  if(c&&caseIsInArchive(c)){ go('archive',c.id); return; }
  if(!c){ showAccessNotice('Diese Akte ist nicht mehr für eine Einreichung verfügbar.'); return; }
  const reason=window.prompt('Abschlussnotiz für die Archivierung:','Akte geschlossen und zur abschließenden Archivprüfung eingereicht.');
  if(reason===null) return;
  if(!reason.trim()){ showAccessNotice('Bitte eine kurze Abschlussnotiz eintragen.'); return; }
  const previous=JSON.parse(JSON.stringify(c));
  const now=Date.now(),actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const event={id:uid(),action:'submitted',actorId,actorTier:currentTier(),actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',ts:now,reason:reason.trim()};
  c.archiveWorkflow={status:'submitted',submittedAt:now,submittedById:actorId,submittedByTier:currentTier(),history:[...(c.archiveWorkflow?.history||[]),event]};
  c.updatedAt=now;
  c.history=[...(c.history||[]),{ts:now,actorId,actorTier:currentTier(),text:'Akte geschlossen und zur Archivierung eingereicht.'}];
  addCaseActivity(c,'Akte geschlossen und zur Archivierung eingereicht.');
  showSavingToast('Akte wird zur Archivierung eingereicht …');
  if(await persistCaseMutation(c,previous,'Akte konnte nicht zur Archivierung eingereicht werden.')){
    showSaveToast('Akte zur Archivierung eingereicht.');
    go('archive',c.id);
  }
}
async function finalizeCaseArchive(caseId){
  if(!isTier3Manager()){ showAccessNotice('Nur ein Tier-3-Manager darf eine Akte endgültig archivieren.'); return; }
  const c=DB.cases.find(item=>item.id===caseId);
  if(!c||c.archiveWorkflow?.status!=='submitted'){ showAccessNotice('Die Akte wurde nicht zur Archivierung eingereicht.'); return; }
  const submission=caseSubmissionFor(c.id);
  if(submission?.status!=='signed'||submission.route!=='signature'){
    showAccessNotice('Die Akte muss zuerst im Application Center von einem Tier-3-Manager unterschrieben werden.');
    return;
  }
  const reason=window.prompt('Abschlussvermerk für die endgültige Archivierung:','Abschlussprüfung durch Tier 3 durchgeführt; Akte wird archiviert.');
  if(reason===null) return;
  if(!reason.trim()){ showAccessNotice('Bitte einen Abschlussvermerk eintragen.'); return; }
  const previous=JSON.parse(JSON.stringify(c));
  const now=Date.now(),actorId=AUTH.profile?.id||AUTH.session?.user?.id||'';
  const event={id:uid(),action:'archived',actorId,actorTier:currentTier(),actorName:AUTH.profile?.display_name||AUTH.profile?.email||'',ts:now,reason:reason.trim()};
  c.archiveWorkflow={...c.archiveWorkflow,status:'archived',archivedAt:now,archivedById:actorId,archivedByTier:currentTier(),history:[...(c.archiveWorkflow.history||[]),event]};
  c.updatedAt=now;
  c.history=[...(c.history||[]),{ts:now,actorId,actorTier:currentTier(),text:'Akte durch Tier 3 endgültig archiviert.'}];
  addCaseActivity(c,'Akte endgültig archiviert.');
  showSavingToast('Akte wird endgültig archiviert …');
  if(await persistCaseMutation(c,previous,'Akte konnte nicht endgültig archiviert werden.')){
    showSaveToast('Akte endgültig archiviert.');
    go('archive',c.id);
  }
}
function renderCaseTable(){
  const q = (document.getElementById('cf_q')?.value||'').toLowerCase();
  const st = document.getElementById('cf_status')?.value||'';
  const tm = document.getElementById('cf_team')?.value||'';
  const ct = document.getElementById('cf_cat')?.value||'';
  let list = DB.cases.filter(c=>!caseIsInArchive(c)).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  list = list.filter(c=>{
    if(st && c.status!==st && caseDisplayStatus(c)!==st) return false;
    if(tm && c.teamInvolved!==tm) return false;
    if(ct && c.category!==ct) return false;
    if(q){
      const hay = [c.stw,c.event,c.description,c.category,c.processCode,c.processTitle,caseDisplayStatus(c)].join(' ').toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
  const rows = list.map(c=>{
    const t = teamById(c.teamInvolved), d = driverById(c.driverInvolved);
    return `<tr class="rowlink" onclick="go('caseform','${c.id}')">
      <td class="pts">${esc(c.stw)}</td>
      <td>${esc(c.event||'—')} <span style="color:var(--grey-2);font-size:11.5px;">/ ${esc(c.sessionType||'')}</span></td>
      <td>${t? `<span class="teamchip"><span class="dot" style="background:${t.color}"></span>${esc(t.name)}</span>`:'—'}</td>
      <td>${esc(driverName(d))}</td>
      <td>${esc(c.processCode?`${c.processCode} · ${c.processTitle||c.category}`:c.category||'—')}</td>
      <td>${esc(c.decision||'—')}</td>
      <td><span class="tag ${statusTagClass(caseDisplayStatus(c))}">${esc(caseDisplayStatus(c))}</span></td>
    </tr>`;
  }).join('');
  document.getElementById('caseTableWrap').innerHTML = `
    <table><thead><tr><th>STW-Nr.</th><th>Event / Session</th><th>Team</th><th>Fahrer</th><th>Kategorie</th><th>Entscheidung</th><th>Status</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><div class="empty"><b>Keine Akten gefunden</b>Passe die Filter an oder eröffne eine neue Akte.</div></td></tr>`}</tbody></table>
    <div class="footer-note">${list.length} von ${DB.cases.length} Akten angezeigt.</div>
  `;
}

function pageDriverCasesOverview(){
  const selectedId=ROUTE.id||DB.drivers[0]?.id||'';
  const driver=driverById(selectedId);
  const cases=driver?casesForDriver(driver.id):[];
  const involved=driver?DB.cases.filter(c=>c.driverInvolved===driver.id):[];
  const decided=involved.filter(c=>c.status==='Entschieden'||c.status==='Archiviert');
  const open=cases.filter(c=>c.status!=='Entschieden'&&c.status!=='Archiviert');
  const penalties=decided.filter(c=>c.decision&&c.decision!=='Keine weitere Untersuchung erforderlich'&&c.decision!=='Fall untersucht – keine Strafe');
  const penaltyPoints=decided.reduce((sum,c)=>sum+(parseInt(c.penaltyPoints)||0),0);
  const categoryCounts={}; cases.forEach(c=>{const key=c.category||'Sonstiger Vorfall'; categoryCounts[key]=(categoryCounts[key]||0)+1;});
  const decisionCounts={}; penalties.forEach(c=>{const key=c.decision||'Sonstige Maßnahme'; decisionCounts[key]=(decisionCounts[key]||0)+1;});
  const chart=(counts, gold=false)=>{const rows=Object.entries(counts).sort((a,b)=>b[1]-a[1]); const max=Math.max(1,...rows.map(item=>item[1])); return rows.length?`<div class="driver-chart">${rows.map(([label,value])=>`<div class="driver-chart-row"><div class="driver-chart-label" title="${esc(label)}">${esc(label)}</div><div class="driver-chart-track"><div class="driver-chart-fill ${gold?'gold':''}" style="width:${value/max*100}%"></div></div><div class="driver-chart-value">${value}</div></div>`).join('')}</div>`:'<div class="driver-overview-empty">Noch keine Auswertung vorhanden.</div>';};
  const caseRows=cases.map(c=>`<tr class="rowlink" onclick="go('caseform','${c.id}')"><td class="pts">${esc(c.stw||'—')}</td><td>${esc(c.event||'—')} <span style="color:var(--grey-2);font-size:11.5px;">/ ${esc(c.sessionType||'')}</span></td><td>${esc(c.category||'—')}</td><td>${esc(c.decision||'—')}</td><td class="pts">${parseInt(c.penaltyPoints)||0}</td><td><span class="tag ${statusTagClass(c.status)}">${esc(c.status||'—')}</span></td></tr>`).join('');
  const team=driver?teamById(driver.teamId):null;
  return `<div class="pagehead"><div><div class="eyebrow">Fahrerkartei · Aktenanalyse</div><h1>Fahrer Cases Overview</h1></div><div class="actions"><button class="btn" onclick="go('drivers')">← Fahrerübersicht</button><button class="btn primary" onclick="go('driverform','${selectedId}')" ${selectedId?'':'disabled'}>Fahrerakte öffnen</button></div></div>
  <div class="panel"><div class="driver-overview-head"><div class="field" style="margin:0;flex:1;"><label for="driver_case_driver">Fahrer auswählen</label><select id="driver_case_driver" class="driver-overview-select" onchange="go('drivercases',this.value)"><option value="">— Fahrer auswählen —</option>${DB.drivers.slice().sort((a,b)=>driverName(a).localeCompare(driverName(b))).map(d=>`<option value="${d.id}" ${d.id===selectedId?'selected':''}>${esc(driverName(d))}${d.number?' #'+esc(d.number):''}</option>`).join('')}</select></div><div class="footer-note" style="margin:0;max-width:380px;">Die Auswertung wird automatisch aus den verknüpften Steward-Akten berechnet.</div></div>${driver?`<div class="driver-overview-profile"><div class="driverface">${driver.photoUrl?`<img src="${esc(driver.photoUrl)}" alt="${esc(driverName(driver))}">`:esc((driver.firstName?.[0]||'')+(driver.lastName?.[0]||''))}</div><div><h2>${esc(driverName(driver))}</h2><p>${team?esc(team.name):'Ohne Team'} · Lizenz ${esc(driver.licenseNo||'nicht ausgestellt')} · Status ${esc(driver.licenseStatus||'Nicht ausgestellt')}</p></div></div><div class="driver-overview-summary"><div class="stat"><div class="n">${cases.length}</div><div class="l">Fälle gesamt</div></div><div class="stat amber"><div class="n">${open.length}</div><div class="l">Offen / Prüfung</div></div><div class="stat green"><div class="n">${decided.length}</div><div class="l">Entschieden</div></div><div class="stat red"><div class="n">${penalties.length}</div><div class="l">Strafen</div></div><div class="stat ${penaltyPoints>=8?'amber':''}"><div class="n">${penaltyPoints} / 12</div><div class="l">Strafpunkte</div></div></div>`:'<div class="driver-overview-empty"><b>Noch keine Fahrer erfasst</b><br>Neue Fahrer erscheinen automatisch in dieser Übersicht.</div>'}</div>
  ${driver?`<div class="grid cols-2"><div class="panel"><h2>Fälle nach <b>Kategorie</b></h2>${chart(categoryCounts)}</div><div class="panel"><h2>Verhängte <b>Strafen</b></h2>${chart(decisionCounts,true)}</div></div><div class="panel"><h2>Verknüpfte <b>Steward-Akten</b></h2><div style="overflow:auto"><table><thead><tr><th>STW-Nr.</th><th>Event / Session</th><th>Kategorie</th><th>Entscheidung</th><th>Punkte</th><th>Status</th></tr></thead><tbody>${caseRows||'<tr><td colspan="6"><div class="driver-overview-empty">Für diesen Fahrer sind noch keine Fälle hinterlegt.</div></td></tr>'}</tbody></table></div><div class="footer-note">Berücksichtigt werden Fälle als betroffener oder geschädigter Fahrer. Strafpunkte und Strafen zählen nur aus entschiedenen bzw. archivierten Fällen, in denen der Fahrer betroffen ist.</div></div>`:''}`;
}

/* ============================= DRIVERS ============================= */
function pageDriverList(){
  return `
  <div class="pagehead">
    <div><div class="eyebrow">Fahrerkartei</div><h1>Fahrer</h1></div>
    <div class="actions"><button class="btn" onclick="go('drivercases')">Fahrer Cases Overview</button><button class="btn primary" onclick="go('driverform')">+ Neuen Fahrer erfassen</button></div>
  </div>
  <div class="panel">
    <div class="searchbar">
      <input id="df_q" type="text" placeholder="Suche nach Name …" oninput="renderDriverTable()">
      <select id="df_team" onchange="renderDriverTable()"><option value="">Alle Teams</option>${teamOptions('',false)}</select>
      <select id="df_lic" onchange="renderDriverTable()"><option value="">Alle Lizenzstatus</option>${selectOptions(['Aktiv','Ausgesetzt','Entzogen','Nicht ausgestellt'],'')}</select>
    </div>
    <div id="driverTableWrap"></div>
  </div>
  `;
}
function renderDriverTable(){
  const q = (document.getElementById('df_q')?.value||'').toLowerCase();
  const tm = document.getElementById('df_team')?.value||'';
  const lic = document.getElementById('df_lic')?.value||'';
  let list = [...DB.drivers].sort((a,b)=> driverName(a).localeCompare(driverName(b)));
  list = list.filter(d=>{
    if(tm && d.teamId!==tm) return false;
    if(lic && (d.licenseStatus||'Nicht ausgestellt')!==lic) return false;
    if(q && !driverName(d).toLowerCase().includes(q)) return false;
    return true;
  });
  const cards = list.map(d=>{
    const t = teamById(d.teamId);
    const pts = driverPenaltyPoints(d.id);
    const ptsClass = pts>=12?'crit':pts>=8?'warn':'';
    const ls = d.licenseStatus || 'Nicht ausgestellt';
    const initials=esc(`${d.firstName?.[0]||''}${d.lastName?.[0]||''}`||'ZFC');
    return `<article class="driver-card" role="link" tabindex="0" onclick="go('driverform','${esc(d.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();go('driverform','${esc(d.id)}')}">
      <div class="driver-card-cover" style="--team-accent:${esc(t?.color||'#45d9ff')}">${d.photoUrl?`<img src="${esc(d.photoUrl)}" alt="" loading="lazy">`:''}<span class="driver-card-number">${d.number?`#${esc(d.number)}`:'DRIVER'}</span><div class="driver-card-avatar">${d.photoUrl?'':initials}</div></div>
      <div class="driver-card-body"><div class="driver-card-identity">${divisionBadge(d)}<h2>${esc(driverName(d)||'Unbenannter Fahrer')}</h2><p>${t?esc(t.name):'Free Driver'} · ${esc(d.division||'Division offen')}</p></div>
        <div class="driver-card-license"><span>LICENZ</span><strong>${esc(d.licenseNo||'NOCH OFFEN')}</strong><span class="tag ${licenseTagClass(ls)}">${esc(ls)}</span></div>
        <div class="driver-card-stats"><div><strong class="${ptsClass}">${pts}<small> / 12</small></strong><span>Strafpunkte</span></div><div><strong>${casesForDriver(d.id).length}</strong><span>Akten</span></div><div><strong>${esc(d.platform||'—')}</strong><span>Plattform</span></div></div>
        <div class="driver-card-action">Fahrerakte öffnen <span aria-hidden="true">→</span></div>
      </div>
    </article>`;
  }).join('');
  document.getElementById('driverTableWrap').innerHTML = cards?`<div class="driver-card-grid">${cards}</div><div class="footer-note">${list.length} von ${DB.drivers.length} Fahrern angezeigt.</div>`:`<div class="empty"><b>Noch keine Fahrer erfasst</b>Lege deinen ersten Fahrer an, um eine Fahrerakte zu erstellen.</div>`;
}

function pageDriverForm(existing){
  const d = existing || {
    id:null, firstName:'', lastName:'', number:'', nationality:'', dob:'', teamId:'',
    division:DIVISIONS[0], platform:PLATFORMS[0], simId:'', discord:'', email:'', debutDate:today(), licenseClass:LICENSE_CLASS[0],
    photoUrl:'', notes:'', licenseNo:'', licenseStatus:'Nicht ausgestellt', licenseIssued:'', licenseExpiry:'',
    rulesAccepted:false, history:[]
  };
  const isNew = !existing;
  const pts = existing? driverPenaltyPoints(d.id) : 0;
  const ptsClass = pts>=12?'crit':pts>=8?'warn':'';

  const suggestions = DRIVER_SUGGESTIONS[d.teamId] || [];

  return `
  <div class="pagehead">
    <div><div class="eyebrow">${isNew?'Neue Fahrerakte':'Fahrerakte'}</div><h1>${isNew?'Fahrer erfassen':esc(driverName(d))}</h1></div>
    <div class="actions"><button class="btn" onclick="go('drivers')">← Zur Übersicht</button>${!isNew?`<button class="btn gold" onclick="go('drivercases','${d.id}')">Cases Overview</button>`:''}</div>
  </div>

  <div class="dossier driver-record ${isNew?'is-new':''}">
    <div class="dossier-head driver-record-head">
      <div style="display:flex;align-items:center;gap:16px;">
        <div class="driverface">${d.photoUrl? `<img src="${esc(d.photoUrl)}">` : (d.firstName? esc((d.firstName[0]||'')+(d.lastName[0]||'')) : '—')}</div>
        <div>
          <div class="stwlabel">Lizenznummer</div>
          <div class="stwno" style="font-size:18px;">${esc(d.licenseNo || '— noch nicht erteilt —')}</div>
        </div>
      </div>
      <div style="text-align:right;">
        <div class="stwlabel">Lizenzstatus</div>
        <span class="tag ${licenseTagClass(d.licenseStatus||'Nicht ausgestellt')}" style="font-size:12px;padding:5px 12px;">${esc(d.licenseStatus||'Nicht ausgestellt')}</span>
      </div>
    </div>
    <div class="dossier-body">

      <div class="sectiontitle">Persönliche Daten</div>
      <div class="grid cols-3">
        <div class="field"><label>Vorname</label><input id="d_firstName" type="text" value="${esc(d.firstName)}" list="drvsug"><datalist id="drvsug">${suggestions.map(s=>`<option value="${esc(s)}">`).join('')}</datalist></div>
        <div class="field"><label>Nachname</label><input id="d_lastName" type="text" value="${esc(d.lastName)}"></div>
        <div class="field"><label>Startnummer</label><input id="d_number" type="text" value="${esc(d.number)}"></div>
      </div>
      <div class="grid cols-3">
        <div class="field"><label>Nationalität</label><input id="d_nationality" type="text" value="${esc(d.nationality)}"></div>
        <div class="field"><label>Geburtsdatum</label><input id="d_dob" type="date" value="${esc(d.dob)}"></div>
        <div class="field"><label>Team</label><select id="d_teamId" onchange="onDriverTeamChange()">${teamOptions(d.teamId,false,true)}</select></div>
      </div>

      <div class="sectiontitle">Sim-Racing-Profil</div>
      <div class="grid cols-3">
        <div class="field"><label>Division</label><select id="d_division">${selectOptions(DIVISIONS, d.division||DIVISIONS[0])}</select></div>
        <div class="field"><label>Plattform</label><select id="d_platform">${selectOptions(PLATFORMS, PLATFORMS.includes(d.platform)?d.platform:PLATFORMS[0])}</select></div>
        <div class="field"><label>Sim-Racing-ID / Handle</label><input id="d_simId" type="text" value="${esc(d.simId)}"></div>
        <div class="field"><label>Discord-Name#ID</label><input id="d_discord" type="text" value="${esc(d.discord)}"></div>
      </div>
      <div class="grid cols-3">
        <div class="field"><label>E-Mail (optional)</label><input id="d_email" type="email" value="${esc(d.email)}"></div>
        <div class="field"><label>Debüt in der Liga</label><input id="d_debutDate" type="date" value="${esc(d.debutDate)}"></div>
        <div class="field"><label>Fahrerklasse</label><input id="d_licenseClass" type="text" value="F1 26" readonly></div>
      </div>
      <div class="grid cols-2">
        <div class="field"><label>Foto-URL (optional)</label><input id="d_photoUrl" type="text" value="${esc(d.photoUrl)}" placeholder="https://…"></div>
        <div class="field"><label>Marktwert (Startwert)</label><input id="d_marketValue" type="text" value="${esc(d.marketValue || '')}" placeholder="z. B. 8.500.000"></div>
      </div>
      <div class="grid cols-2">
        <div class="field"><label>Einkaufspreis (Startwert)</label><input id="d_purchasePrice" type="text" value="${esc(d.purchasePrice || '')}" placeholder="z. B. 6.900.000"></div>
        <div class="field"><label>Bemerkungen der Stewards</label><textarea id="d_notes" placeholder="Interne Notizen zum Fahrer …">${esc(d.notes)}</textarea></div>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap;margin:22px 0;">
        <button class="btn primary" onclick="saveDriver('${d.id||''}')">Fahrerakte speichern</button>
        ${!isNew? `<button class="btn gold" onclick="launchMarketRequest('${d.id}')">Marktwert bestimmen</button>`:''}
        ${!isNew? `<button class="btn danger" onclick="deleteDriver('${d.id}')">Fahrerakte löschen</button>`:''}
      </div>

      ${!isNew? `
      <div class="sectiontitle">Racing-Lizenz</div>
      <div class="grid cols-3" style="margin-bottom:6px;">
        <div class="stat"><div class="n pts ${ptsClass}">${pts} / 12</div><div class="l">Strafpunkte (rollierend)</div></div>
        <div class="stat"><div class="n" style="font-size:15px;">${fmtDate(d.licenseIssued)}</div><div class="l">Lizenz erteilt am</div></div>
        <div class="stat"><div class="n" style="font-size:15px;">${fmtDate(d.licenseExpiry)}</div><div class="l">Gültig bis</div></div>
      </div>
      ${pts>=12? `<p style="color:#ff5a6b;font-size:13px;"><b>Hinweis:</b> Der Fahrer hat die Schwelle von 12 Strafpunkten erreicht. Gemäß Reglement ist eine Rennsperre zu prüfen.</p>`:''}
      <label class="checkline" style="margin:14px 0;"><input type="checkbox" id="d_rulesAccepted" ${d.rulesAccepted?'checked':''}> Fahrer hat das Sportreglement der ZFC Racing gelesen und akzeptiert</label>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${(!d.licenseStatus || d.licenseStatus==='Nicht ausgestellt')? `<button class="btn gold" onclick="issueLicense('${d.id}')">Lizenz erteilen</button>` : ''}
        ${d.licenseStatus==='Aktiv'? `<button class="btn" onclick="setLicenseStatus('${d.id}','Ausgesetzt')">Lizenz aussetzen</button>`:''}
        ${d.licenseStatus==='Aktiv'? `<button class="btn danger" onclick="setLicenseStatus('${d.id}','Entzogen')">Lizenz entziehen</button>`:''}
        ${(d.licenseStatus==='Ausgesetzt'||d.licenseStatus==='Entzogen')? `<button class="btn" onclick="setLicenseStatus('${d.id}','Aktiv')">Lizenz reaktivieren</button>`:''}
        ${d.licenseStatus && d.licenseStatus!=='Nicht ausgestellt'? `<button class="btn gold" onclick="printLicense('${d.id}')">Lizenz als PDF</button>`:''}
      </div>

      <div class="sectiontitle">Verknüpfte Steward-Akten</div>
      ${casesForDriver(d.id).length? `
      <table><thead><tr><th>STW-Nr.</th><th>Event</th><th>Kategorie</th><th>Entscheidung</th><th>Status</th></tr></thead><tbody>
        ${casesForDriver(d.id).map(c=>`<tr class="rowlink" onclick="go('caseform','${c.id}')">
          <td class="pts">${esc(c.stw)}</td><td>${esc(c.event||'—')}</td><td>${esc(c.category||'—')}</td>
          <td>${esc(c.decision||'—')}</td><td><span class="tag ${statusTagClass(c.status)}">${esc(c.status)}</span></td>
        </tr>`).join('')}
      </tbody></table>` : `<div class="empty">Für diesen Fahrer wurden noch keine Fälle erfasst.</div>`}

      <div class="sectiontitle">Transferhistorie</div>
      ${transfersForDriver(d.id).length? `
      <table><thead><tr><th>Datum</th><th>Von</th><th>Nach</th><th>Notiz</th></tr></thead><tbody>
        ${transfersForDriver(d.id).map(t=>`<tr><td>${fmtDate(t.date)}</td><td>${esc(teamById(t.fromTeamId)?.name||'—')}</td><td>${esc(teamById(t.toTeamId)?.name||'—')}</td><td>${esc(t.note||'—')}</td></tr>`).join('')}
      </tbody></table>` : `<div class="empty">Keine Transfers erfasst.</div>`}
      ` : `<div class="footer-note">Speichere die Fahrerakte zuerst, um eine Lizenz zu erteilen und Fälle zu verknüpfen.</div>`}

    </div>
  </div>
  `;
}
function onDriverTeamChange(){ /* placeholder for future dependent logic */ }

function formatCurrency(value, currency='EUR'){
  const number = Number(value || 0);
  return new Intl.NumberFormat('de-DE',{style:'currency',currency:currency||'EUR',maximumFractionDigits:0}).format(number);
}

function addDriverAudit(driverId, text){
  const d = driverById(driverId); if(!d) return;
  d.history = d.history || [];
  d.history.push({ts:Date.now(), text});
}

function launchMarketRequest(driverId){
  const request = createMarketRequestForDriver(driverId);
  if(!request) return;
  go('market', request.id);
}

function createMarketRequestForDriver(driverId){
  const d = driverById(driverId); if(!d) return null;
  const existing = DB.marketRequests.find(req=>req.driverId===driverId && req.status!=='Abgeschlossen');
  if(existing) return existing;
  const request = {
    id: uid(),
    requestId: `FM-${String(DB.marketRequests.length + 101).padStart(4,'0')}`,
    driverId: d.id,
    driverName: driverName(d),
    driverNumber: d.number || '',
    teamId: d.teamId || '',
    division: d.division || '',
    status: 'Neu',
    createdBy: 'Aktiver Benutzer',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    marketValue: d.marketValue || '',
    purchasePrice: d.purchasePrice || '',
    proposal: d.marketValue || '',
    finalValue: d.marketValue || '',
    reason: '',
    responsible: '',
    approvalDate: '',
    approvedBy: '',
    purchaseReason: '',
    history: [{ts:Date.now(), text:'Marktwert-Anfrage eröffnet'}],
    auditLog: [{ts:Date.now(), text:'Anfrage erstellt'}]
  };
  DB.marketRequests.push(request);
  d.marketValue = d.marketValue || '';
  d.purchasePrice = d.purchasePrice || '';
  d.marketHistory = d.marketHistory || [];
  persist.marketRequests();
  return request;
}

function pageMarketOverview(){
  const rows = [...DB.marketRequests].sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0)).map(req => {
    const driver = driverById(req.driverId);
    const team = teamById(req.teamId || driver?.teamId);
    return `<tr class="rowlink" onclick="go('market','${req.id}')">
      <td class="pts">${esc(req.requestId || '—')}</td>
      <td>${esc(driver ? driverName(driver) : (req.driverName || '—'))}</td>
      <td>${esc(req.driverNumber || driver?.number || '—')}</td>
      <td>${esc(team?.name || '—')}</td>
      <td>${esc(req.division || driver?.division || '—')}</td>
      <td><span class="tag ${statusTagClass(req.status === 'Neu' ? 'open' : req.status === 'Bewertung erforderlich' ? 'invest' : req.status === 'Bestätigt' || req.status === 'Werte festgelegt' ? 'decided' : 'archived')}">${esc(req.status||'Neu')}</span></td>
      <td>${esc(req.createdBy || '—')}</td>
      <td>${fmtDateTime(req.createdAt)}</td>
      <td>${esc(req.finalValue || req.proposal || req.marketValue || '—')}</td>
      <td>${esc(req.purchasePrice || '—')}</td>
      <td>${esc(req.responsible || '—')}</td>
    </tr>`;
  }).join('');

  return `
    <div class="pagehead">
      <div><div class="eyebrow">Fahrermarkt</div><h1>Marktwert-Anfragen</h1></div>
      <div class="actions"><button class="btn primary" onclick="go('drivers')">Fahrerübersicht</button></div>
    </div>
    <div class="panel">
      <div class="searchbar">
        <input id="market_q" type="text" placeholder="Suche nach Fahrer, Team, Anfrage-ID…" oninput="renderMarketTable()">
        <select id="market_status" onchange="renderMarketTable()">
          <option value="">Alle Status</option>
          <option value="Neu">Neu</option>
          <option value="In Prüfung">In Prüfung</option>
          <option value="Bewertung erforderlich">Bewertung erforderlich</option>
          <option value="Werte festgelegt">Werte festgelegt</option>
          <option value="Zur Bestätigung">Zur Bestätigung</option>
          <option value="Bestätigt">Bestätigt</option>
          <option value="Abgelehnt">Abgelehnt</option>
          <option value="Abgeschlossen">Abgeschlossen</option>
        </select>
      </div>
      <div id="marketTableWrap"></div>
    </div>
  `;
}

function renderMarketTable(){
  const q = (document.getElementById('market_q')?.value||'').toLowerCase();
  const st = (document.getElementById('market_status')?.value || '');
  let list = [...DB.marketRequests].sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0));
  list = list.filter(req => {
    if(st && req.status !== st) return false;
    if(!q) return true;
    const hay = [req.requestId, req.driverName, req.driverNumber, req.createdBy, req.status, (teamById(req.teamId || driverById(req.driverId)?.teamId)?.name||'')].join(' ').toLowerCase();
    return hay.includes(q);
  });
  const rows = list.map(req => {
    const driver = driverById(req.driverId);
    const team = teamById(req.teamId || driver?.teamId);
    return `<tr class="rowlink" onclick="go('market','${req.id}')">
      <td class="pts">${esc(req.requestId || '—')}</td>
      <td>${esc(driver ? driverName(driver) : (req.driverName || '—'))}</td>
      <td>${esc(req.driverNumber || driver?.number || '—')}</td>
      <td>${esc(team?.name || '—')}</td>
      <td>${esc(req.division || driver?.division || '—')}</td>
      <td><span class="tag ${statusTagClass(req.status === 'Neu' ? 'open' : req.status === 'Bewertung erforderlich' ? 'invest' : req.status === 'Bestätigt' || req.status === 'Werte festgelegt' ? 'decided' : 'archived')}">${esc(req.status || 'Neu')}</span></td>
      <td>${esc(req.createdBy || '—')}</td>
      <td>${fmtDateTime(req.createdAt)}</td>
      <td>${esc(req.finalValue || req.proposal || req.marketValue || '—')}</td>
      <td>${esc(req.purchasePrice || '—')}</td>
      <td>${esc(req.responsible || '—')}</td>
    </tr>`;
  }).join('');
  document.getElementById('marketTableWrap').innerHTML = `
    <table>
      <thead><tr><th>Anfrage-ID</th><th>Fahrer</th><th>Nr.</th><th>Team</th><th>Division</th><th>Status</th><th>Ersteller</th><th>Erstellt</th><th>Marktwert</th><th>Einkaufspreis</th><th>Bearbeiter</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="11"><div class="empty"><b>Keine Marktwert-Anfragen</b>Der erste Fahrermarkt-Antrag erscheint hier automatisch.</div></td></tr>`}</tbody>
    </table>
    <div class="footer-note">${list.length} von ${DB.marketRequests.length} Anfragen angezeigt.</div>
  `;
}

function pageMarketRequestDetail(id){
  const request = DB.marketRequests.find(r=>r.id===id);
  if(!request) return `<div class="panel"><h2>Marktwert-Anfrage nicht gefunden</h2><p class="empty">Diese Anfrage existiert nicht mehr.</p></div>`;
  const driver = driverById(request.driverId);
  const team = teamById(request.teamId || driver?.teamId);
  return `
    <div class="pagehead">
      <div><div class="eyebrow">Fahrermarkt / Akte</div><h1>${esc(request.requestId || 'Marktwert-Akte')}</h1></div>
      <div class="actions"><button class="btn" onclick="go('market')">← Übersicht</button></div>
    </div>
    <div class="grid cols-2" style="align-items:start;">
      <aside class="panel">
        <h2>Fahrerprofil</h2>
        <div class="driver-overview-profile" style="margin-bottom:8px;">
          <div class="driverface">${driver?.photoUrl?`<img src="${esc(driver.photoUrl)}" alt="${esc(driverName(driver))}">`:esc((driver?.firstName?.[0]||'')+(driver?.lastName?.[0]||''))}</div>
          <div><h2 style="font-size:18px;">${esc(driver ? driverName(driver) : request.driverName)}</h2><p>${esc(team?.name || '—')} · ${esc(request.division || driver?.division || '—')}</p></div>
        </div>
        <div class="field"><label>Discord</label><input value="${esc(driver?.discord || '—')}" readonly></div>
        <div class="field"><label>Fahrernummer</label><input value="${esc(request.driverNumber || driver?.number || '—')}" readonly></div>
        <div class="field"><label>Nationalität</label><input value="${esc(driver?.nationality || '—')}" readonly></div>
        <div class="field"><label>Team</label><input value="${esc(team?.name || '—')}" readonly></div>
        <div class="field"><label>Division</label><input value="${esc(request.division || driver?.division || '—')}" readonly></div>
        <div class="field"><label>Status</label><input value="${esc(request.status || 'Neu')}" readonly></div>
        <div class="field"><label>Anfrage-ID</label><input value="${esc(request.requestId)}" readonly></div>
        <div class="field"><label>Ersteller</label><input value="${esc(request.createdBy)}" readonly></div>
        <div class="field"><label>Datum</label><input value="${fmtDateTime(request.createdAt)}" readonly></div>
        <div class="field"><label>Bearbeiter</label><input value="${esc(request.responsible || '—')}" readonly></div>
        <div class="field"><label>Letzte Änderung</label><input value="${fmtDateTime(request.updatedAt || request.createdAt)}" readonly></div>
      </aside>
      <section class="panel">
        <h2>Bearbeitungsprozess</h2>
        <div class="field"><label>Begründung für die Marktwertbestimmung</label><textarea id="market_reason" placeholder="Pace, Qualifying Pace, Race Pace, Konstanz, Racecraft, Teamfähigkeit, Entwicklungspotenzial…">${esc(request.reason || '')}</textarea></div>
        <div class="grid cols-2">
          <div class="field"><label>Vorgeschlagener Marktwert</label><input id="market_proposal" type="text" value="${esc(request.proposal || request.marketValue || '')}" placeholder="z. B. 8.000.000"></div>
          <div class="field"><label>Finaler Marktwert</label><input id="market_final" type="text" value="${esc(request.finalValue || request.marketValue || '')}" placeholder="z. B. 9.000.000"></div>
          <div class="field"><label>Einkaufspreis</label><input id="market_purchase" type="text" value="${esc(request.purchasePrice || '')}" placeholder="z. B. 7.000.000"></div>
          <div class="field"><label>Verantwortlicher Bearbeiter</label><input id="market_responsible" type="text" value="${esc(request.responsible || '')}"></div>
        </div>
        <div class="field"><label>Begründung für den Einkaufspreis</label><textarea id="market_purchase_reason" placeholder="Begründung des Einkaufspreises, Risiken, Potenzial, Vertragssituation…">${esc(request.purchaseReason || '')}</textarea></div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin: 14px 0;">
          <button class="btn primary" onclick="saveMarketRequest('${request.id}')">Speichern</button>
          <button class="btn gold" onclick="updateMarketStatus('${request.id}','Zur Bestätigung')">Zur Bestätigung</button>
          <button class="btn" onclick="updateMarketStatus('${request.id}','Bestätigt')">Bestätigen</button>
          <button class="btn danger" onclick="updateMarketStatus('${request.id}','Abgelehnt')">Ablehnen</button>
        </div>
        <div class="sectiontitle">Audit Log</div>
        <table><thead><tr><th>Datum</th><th>Ereignis</th></tr></thead>
          <tbody>${(request.auditLog || []).slice().reverse().map(entry => `<tr><td>${fmtDateTime(entry.ts)}</td><td>${esc(entry.text)}</td></tr>`).join('') || '<tr><td colspan="2"><div class="empty">Noch keine Aktivitäten.</div></td></tr>'}</tbody>
        </table>
      </section>
    </div>
  `;
}

function updateMarketStatus(id, status){
  const request = DB.marketRequests.find(r=>r.id===id); if(!request) return;
  request.status = status;
  request.updatedAt = Date.now();
  request.auditLog = request.auditLog || [];
  request.auditLog.push({ts:Date.now(), text:`Status geändert auf ${status}`});
  if(status === 'Bestätigt' && request.finalValue){
    const driver = driverById(request.driverId);
    if(driver){
      driver.marketValue = request.finalValue;
      driver.purchasePrice = request.purchasePrice || driver.purchasePrice || '';
      driver.marketValueDate = new Date().toISOString().slice(0,10);
      driver.marketValueConfirmedBy = request.responsible || request.createdBy || 'System';
      driver.marketHistory = driver.marketHistory || [];
      driver.marketHistory.push({date: driver.marketValueDate, marketValue: request.finalValue, purchasePrice: driver.purchasePrice, status: 'Bestätigt', bearbeiter: driver.marketValueConfirmedBy});
      addDriverAudit(driver.id, `Marktwert bestätigt: ${request.finalValue}`);
    }
  }
  persist.marketRequests();
  go('market', id);
}

function saveMarketRequest(id){
  const request = DB.marketRequests.find(r=>r.id===id); if(!request) return;
  const reason = document.getElementById('market_reason')?.value.trim();
  const proposal = document.getElementById('market_proposal')?.value.trim();
  const finalValue = document.getElementById('market_final')?.value.trim();
  const purchasePrice = document.getElementById('market_purchase')?.value.trim();
  const responsible = document.getElementById('market_responsible')?.value.trim();
  const purchaseReason = document.getElementById('market_purchase_reason')?.value.trim();
  if(!reason || !proposal || !purchasePrice || !responsible){
    alert('Begründung, Marktwert, Einkaufspreis und verantwortlicher Bearbeiter müssen vor der Bestätigung eingegeben werden.');
    return;
  }
  request.reason = reason;
  request.proposal = proposal;
  request.finalValue = finalValue || proposal;
  request.purchasePrice = purchasePrice;
  request.purchaseReason = purchaseReason;
  request.responsible = responsible;
  request.marketValue = finalValue || proposal;
  const driver = driverById(request.driverId);
  if(driver){
    driver.marketValue = finalValue || proposal;
    driver.purchasePrice = purchasePrice;
    driver.updatedAt = Date.now();
    addDriverAudit(driver.id, `Marktwert und Einkaufspreis aktualisiert: ${driver.marketValue} / ${driver.purchasePrice}`);
  }
  request.updatedAt = Date.now();
  request.auditLog = request.auditLog || [];
  request.auditLog.push({ts:Date.now(), text:'Marktwertdaten gespeichert'});
  if(request.status === 'Neu') request.status = 'In Prüfung';
  persist.marketRequests();
  go('market', id);
}

function renderCaseTable(){
  const q = (document.getElementById('cf_q')?.value||'').toLowerCase();
  const st = document.getElementById('cf_status')?.value||'';
  const tm = document.getElementById('cf_team')?.value||'';
  const ct = document.getElementById('cf_cat')?.value||'';
  let list = DB.cases.filter(c=>!caseIsInArchive(c)).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  list = list.filter(c=>{
    if(String(c.status||'').startsWith('An Tier ') || c.status === 'Zurück an Tier 1') {
      if(st !== 'Eskaliert' && st !== 'Zurück an Tier 1' && st !== '') return false;
    }
    if(st && c.status!==st && caseDisplayStatus(c)!==st && !(st==='Eskaliert' && String(c.status||'').startsWith('An Tier ')) && !(st==='Zurück an Tier 1' && c.status==='Zurück an Tier 1')) return false;
    if(tm && c.teamInvolved!==tm) return false;
    if(ct && c.category!==ct && c.processGroup!==ct) return false;
    if(q){
      const hay = [c.stw,c.event,c.description,c.category,c.processCode,c.processTitle,caseDisplayStatus(c)].join(' ').toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
  const rows = list.map(c=>{
    const t = teamById(c.teamInvolved), d = driverById(c.driverInvolved);
    return `<tr class="rowlink" onclick="go('caseform','${c.id}')">
      <td class="pts">${esc(c.stw)}</td>
      <td>${esc(c.event||'—')} <span style="color:var(--grey-2);font-size:11.5px;">/ ${esc(c.sessionType||'')}</span></td>
      <td>${t? `<span class="teamchip"><span class="dot" style="background:${t.color}"></span>${esc(t.name)}</span>`:'—'}</td>
      <td>${esc(driverName(d))}</td>
      <td>${esc(c.processCode?`${c.processCode} · ${c.processTitle||c.category}`:c.category||'—')}</td>
      <td>${esc(c.decision||'—')}</td>
      <td><span class="tag ${statusTagClass(caseDisplayStatus(c))}">${esc(caseDisplayStatus(c))}</span></td>
    </tr>`;
  }).join('');
  document.getElementById('caseTableWrap').innerHTML = `
    <table><thead><tr><th>STW-Nr.</th><th>Event / Session</th><th>Team</th><th>Fahrer</th><th>Kategorie</th><th>Entscheidung</th><th>Status</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><div class="empty"><b>Keine Akten gefunden</b>Passe die Filter an oder eröffne eine neue Akte.</div></td></tr>`}</tbody></table>
    <div class="footer-note">${list.length} von ${DB.cases.filter(c => !String(c.status||'').startsWith('An Tier ')).length} Akten angezeigt.</div>
  `;
}

function openTier3EscalationDialog(caseId){
  const existing = document.getElementById('tier3Modal');
  if(existing) existing.remove();
  const modal = document.createElement('div');
  modal.id = 'tier3Modal';
  modal.style.position = 'fixed'; modal.style.inset = '0'; modal.style.background = 'rgba(0,0,0,.68)'; modal.style.display = 'grid'; modal.style.placeItems = 'center'; modal.style.zIndex = '2000';
  modal.innerHTML = `
    <div style="width:min(700px,calc(100vw - 32px));background:var(--black-2);border:1px solid var(--line);padding:24px 22px;box-shadow:0 20px 50px rgba(0,0,0,.45);">
      <div class="eyebrow">Steward-System</div>
      <h2 style="margin:8px 0 16px; font-size:27px;">Fall eskalieren</h2>
      <div class="field"><label>Ziel der Eskalierung</label><select id="tier3_target"><option value="2">Tier 2 · Fachprüfung</option><option value="3" selected>Tier 3 · Leitung</option></select></div>
      <div class="field"><label>Warum wird eskaliert?</label><textarea id="tier3_reason" placeholder="Bitte die konkrete Ursache, Beweislage, Regelauslegung oder weitere Prüfung nennen." required></textarea></div>
      <div class="field"><label>Was wird benötigt?</label><textarea id="tier3_needed" placeholder="z. B. Entscheidung, Prüfung, Beweismittel, Freigabe, Finanzabwicklung, Team-Koordination, zusätzliche Analyse…" required></textarea></div>
      <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap; margin-top:18px;">
        <button class="btn" onclick="document.getElementById('tier3Modal').remove()">Abbrechen</button>
        <button class="btn primary" onclick="submitTier3Escalation('${caseId}')">Eskalierung durchführen</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function submitTier3Escalation(caseId){
  const reason = document.getElementById('tier3_reason')?.value.trim();
  const needed = document.getElementById('tier3_needed')?.value.trim();
  if(!reason || !needed){ alert('Bitte sowohl den Eskalierungsgrund als auch die benötigten Unterlagen bzw. die benötigte Unterstützung angeben.'); return; }
  const targetTier=Number(document.getElementById('tier3_target')?.value||3);
  const c = DB.cases.find(item=>item.id===caseId); if(!c) return;
  c.status = `An Tier ${targetTier} eskaliert`;
  c.updatedAt = Date.now();
  c.history = c.history || [];
  c.history.push({ts:Date.now(), text:`Fall an Tier ${targetTier} eskaliert – ${reason}`});
  const escalation = {
    id: uid(),
    caseId: c.id,
    sourceType: 'case',
    stw: c.stw,
    caseName: c.event || 'Steward-Fall',
    drivers: [driverName(driverById(c.driverInvolved)), driverName(driverById(c.driverAffected))].filter(Boolean).join(', ') || '—',
    type: c.category || 'Steward-Fall',
    reason,
    requiredSupport: needed,
    originalSteward: c.stewardChairman || 'Steward Team',
    escalatedAt: Date.now(),
    status: `An Tier ${targetTier} eskaliert`,
    targetTier,
    tier3User: targetTier===3?'Tier 3':'',
    updatedAt: Date.now(),
    feedback: ''
  };
  DB.escalations.push(escalation);
  addCaseActivity(c,`An Tier ${targetTier} eskaliert: ${reason}`);
  DB.marketRequests = DB.marketRequests || [];
  persist.cases(); persist.escalations();
  document.getElementById('tier3Modal')?.remove();
  go(targetTier===3 ? 'escalations-t3' : 'escalations-t2', escalation.id);
}

function pageEscalationHub(){
  const tier2Count = DB.escalations.filter(item=>Number(item.targetTier||3)===2).length;
  const tier3Count = DB.escalations.filter(item=>Number(item.targetTier||3)===3).length;
  return `
    <div class="pagehead">
      <div><div class="eyebrow">Steward-Workflow</div><h1>Eskalierungen</h1></div>
    </div>
    <div class="grid cols-2">
      <div class="panel" style="cursor:pointer;" onclick="go('escalations-t2')">
        <div class="eyebrow">Tier 2</div>
        <h2>Fachprüfung</h2>
        <p>Für komplexe technische Fälle, Fahrerprüfungen und fachliche Rückfragen an Tier 2.</p>
        <div class="stat red" style="margin-top:12px;">
          <div class="n">${tier2Count}</div>
          <div class="l">offene Eskalierungen</div>
        </div>
      </div>
      <div class="panel" style="cursor:pointer;" onclick="go('escalations-t3')">
        <div class="eyebrow">Tier 3</div>
        <h2>Leitung / Finale Freigabe</h2>
        <p>Für Leitung, Finalentscheidung, Transfers mit Freigabe und finanzielle Abwicklung.</p>
        <div class="stat gold" style="margin-top:12px;">
          <div class="n">${tier3Count}</div>
          <div class="l">offene Eskalierungen</div>
        </div>
      </div>
    </div>
    <div class="panel">
      <h2>Regel für Eskalierungen</h2>
      <p>Jede Eskalierung muss immer einen klaren Kommentar enthalten: <strong>Warum wird eskaliert?</strong> und <strong>Was wird benötigt?</strong>. So bleibt der Ablauf sauber, nachvollziehbar und schnell bearbeitbar.</p>
    </div>
  `;
}

function pageEscalations(targetTier = null){
  const tier = Number(targetTier || AUTH.profile?.access_tier || 2);
  const visibleEscalations = DB.escalations.filter(item => Number(item.targetTier || 3) === tier);
  const rows = visibleEscalations.length ? visibleEscalations.map(e => {
    const targetPage = tier === 3 ? 'escalations-t3' : 'escalations-t2';
    return `<tr class="rowlink" onclick="go('${targetPage}','${e.id}')">
      <td class="pts">${esc(e.stw || '—')}</td>
      <td>${esc(e.caseName || '—')}</td>
      <td>${esc(e.drivers || '—')}</td>
      <td>${esc(e.type || '—')}</td>
      <td>Tier ${Number(e.targetTier || 3)}</td>
      <td>${esc(e.reason || '—')}</td>
      <td>${esc(e.requiredSupport || '—')}</td>
      <td>${esc(e.originalSteward || '—')}</td>
      <td>${fmtDateTime(e.escalatedAt)}</td>
      <td><span class="tag ${e.status === 'Zurück an Tier 1' ? 'open' : 'invest'}">${esc(e.status || 'An Tier '+(e.targetTier||3)+' eskaliert')}</span></td>
    </tr>`;
  }).join('') : '<tr><td colspan="10"><div class="empty"><b>Keine Eskalierungen</b>In diesem Bereich sind derzeit keine Fälle offen.</div></td></tr>';
  return `
    <div class="pagehead">
      <div><div class="eyebrow">Tier ${tier}</div><h1>Eskalierungen an Tier ${tier}</h1></div>
    </div>
    <div class="panel">
      <table>
        <thead><tr><th>STW-Nummer</th><th>Fallname</th><th>beteiligte Fahrer</th><th>Falltyp</th><th>Ziel</th><th>Eskalierungsgrund</th><th>Benötigt</th><th>Steward</th><th>Eskalierungsdatum</th><th>Status</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function pageEscalationDetail(id){
  const e = DB.escalations.find(item=>item.id===id); if(!e) return `<div class="panel"><h2>Eskalierung nicht gefunden</h2></div>`;
  const targetTier = Number(e.targetTier || 3);
  const backPage = ROUTE.page === 'escalations-t3' ? 'escalations-t3' : ROUTE.page === 'escalations-t2' ? 'escalations-t2' : 'escalations';
  const isTransferEscalation = e.sourceType === 'transfer';
  return `
    <div class="pagehead">
      <div><div class="eyebrow">${targetTier === 2 ? 'Tier 2 / Fachprüfung' : 'Tier 3 / Leitung'}</div><h1>${esc(e.stw || 'Eskalierung')}</h1></div>
      <div class="actions"><button class="btn" onclick="go('${backPage}')">← Übersicht</button></div>
    </div>
    <div class="grid cols-2" style="align-items:start;">
      <div class="panel">
        <h2>Fallinformationen</h2>
        <div class="field"><label>STW-Nummer</label><input value="${esc(e.stw || '—')}" readonly></div>
        <div class="field"><label>Fallname</label><input value="${esc(e.caseName || '—')}" readonly></div>
        <div class="field"><label>beteiligte Fahrer</label><input value="${esc(e.drivers || '—')}" readonly></div>
        <div class="field"><label>Falltyp</label><input value="${esc(e.type || '—')}" readonly></div>
        <div class="field"><label>Ziel der Eskalierung</label><input value="Tier ${targetTier}" readonly></div>
        <div class="field"><label>ursprünglicher Steward</label><input value="${esc(e.originalSteward || '—')}" readonly></div>
      </div>
      <div class="panel">
        <h2>${targetTier === 3 ? 'Tier-3-Bearbeitung' : 'Tier-2-Bearbeitung'}</h2>
        <div class="field"><label>Warum wird eskaliert?</label><textarea readonly>${esc(e.reason || '')}</textarea></div>
        <div class="field"><label>Was wird benötigt?</label><textarea readonly>${esc(e.requiredSupport || '')}</textarea></div>
        <div class="field"><label>${targetTier === 3 ? 'Tier-3' : 'Tier-2'}-Feedback</label><textarea id="tier3_feedback" placeholder="Entscheidung, Hinweise, notwendige Korrekturen, zusätzliche Untersuchungen, Prozesshinweise…">${esc(e.feedback || '')}</textarea></div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          ${isTransferEscalation && targetTier === 3 ? '<button class="btn primary" onclick="confirmTransferEscalation(\'${e.id}\')">Transfer bestätigen &amp; Finanzabwicklung erstellen</button>' : ''}
          <button class="btn" onclick="returnTier3ToSteward('${e.id}')">An Tier 1 zurückgeben</button>
        </div>
      </div>
    </div>
  `;
}

function returnTier3ToSteward(id){
  const escalation = DB.escalations.find(item=>item.id===id); if(!escalation) return;
  const caseData = DB.cases.find(item=>item.id===escalation.caseId); if(!caseData) return;
  if(caseData) {
    caseData.status = 'Zurück an Tier 1';
    caseData.updatedAt = Date.now();
    caseData.history = caseData.history || [];
    caseData.history.push({ts:Date.now(), text:'Fall durch Tier 3 an Tier 1 zurückgegeben'});
    addCaseActivity(caseData,'Durch Tier 3 an Tier 1 zurückgegeben.');
  }
  escalation.status = 'Zurück an Tier 1';
  escalation.feedback = document.getElementById('tier3_feedback')?.value.trim() || escalation.feedback || '';
  escalation.updatedAt = Date.now();
  escalation.auditLog = escalation.auditLog || [];
  escalation.auditLog.push({ts:Date.now(), text:'Rückgabe an Tier 1 durchgeführt'});
  persist.cases(); persist.escalations();
  go('escalations', id);
}

async function saveDriver(id){
  const v = i=>document.getElementById(i).value;
  let d = id? driverById(id) : null;
  const isNew = !d;
  if(isNew && !v('d_firstName').trim() && !v('d_lastName').trim()){
    alert('Bitte mindestens Vor- oder Nachname angeben.');
    return;
  }
  if(isNew){ d = {id:uid(), createdAt:Date.now(), licenseStatus:'Nicht ausgestellt', history:[]}; DB.drivers.push(d); }
  Object.assign(d, {
    firstName:v('d_firstName'), lastName:v('d_lastName'), number:v('d_number'),
    nationality:v('d_nationality'), dob:v('d_dob'), teamId:v('d_teamId'),
    division:v('d_division'),
    platform:v('d_platform'), simId:v('d_simId'), discord:v('d_discord'), email:v('d_email'),
    debutDate:v('d_debutDate'), licenseClass:'F1 26', photoUrl:v('d_photoUrl'),
    marketValue:v('d_marketValue').trim(), purchasePrice:v('d_purchasePrice').trim(),
    notes:v('d_notes'), updatedAt:Date.now(),
  });
  if(!isNew && document.getElementById('d_rulesAccepted')) d.rulesAccepted = document.getElementById('d_rulesAccepted').checked;
  showSavingToast(isNew?'Neue Fahrerakte wird gespeichert …':'Fahrerakte wird gespeichert …');
  await persist.drivers();
  showSaveToast(isNew?'Fahrerakte angelegt und gespeichert.':'Fahrerakte gespeichert.');
  go('driverform', d.id);
}
async function deleteDriver(id){
  if(!confirm('Diese Fahrerakte unwiderruflich löschen? Verknüpfte Fälle bleiben erhalten, verweisen aber ins Leere.')) return;
  DB.drivers = DB.drivers.filter(d=>d.id!==id);
  await persist.drivers();
  go('drivers');
}
async function issueLicense(id){
  const d = driverById(id);
  const accepted = document.getElementById('d_rulesAccepted').checked;
  if(!accepted){ alert('Der Fahrer muss das Sportreglement akzeptieren, bevor die Lizenz erteilt werden kann.'); return; }
  try{ d.licenseNo = nextLicenseNo(); }
  catch(error){ showAccessNotice(error.message); return; }
  d.licenseStatus = 'Aktiv';
  d.licenseIssued = today();
  const exp = new Date(); exp.setFullYear(exp.getFullYear()+1);
  d.licenseExpiry = exp.toISOString().slice(0,10);
  d.rulesAccepted = true;
  d.history = d.history||[]; d.history.push({ts:Date.now(), text:`Lizenz ${d.licenseNo} erteilt.`});
  await persist.drivers();
  go('driverform', id);
}
async function setLicenseStatus(id, status){
  const d = driverById(id);
  if(status==='Entzogen' && !confirm('Lizenz wirklich entziehen?')) return;
  d.licenseStatus = status;
  d.history = d.history||[]; d.history.push({ts:Date.now(), text:`Lizenzstatus geändert zu: ${status}`});
  await persist.drivers();
  go('driverform', id);
}

/* ============================= TEAMS ============================= */
function pageTeams(){
  const freeDrivers = DB.drivers.filter(d=>!d.teamId).sort((a,b)=>driverName(a).localeCompare(driverName(b)));
  const cards = DB.teams.map(t=>{
    const roster = DB.drivers.filter(d=>d.teamId===t.id);
    const caseCount = DB.cases.filter(c=>c.teamInvolved===t.id).length;
    return `
    <div class="panel" style="border-top:3px solid ${t.color};padding-top:16px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <div class="teamchip" style="font-size:16px;font-weight:800;"><span class="dot" style="background:${t.color}"></span>${esc(t.name)}</div>
          <div style="color:var(--grey-2);font-size:12px;margin-top:2px;">${esc(t.country||'')}</div>
        </div>
        <div style="text-align:right;font-family:var(--mono);">
          <div style="font-size:20px;font-weight:700;">${caseCount}</div>
          <div style="font-size:10px;color:var(--grey-2);text-transform:uppercase;">Fälle</div>
        </div>
      </div>
      <div class="sectiontitle" style="margin:14px 0 8px;">Aufstellung (${roster.length})</div>
      ${roster.length? roster.map(d=>`<div class="rowlink" onclick="go('driverform','${d.id}')" style="padding:6px 4px;display:flex;justify-content:space-between;border-bottom:1px solid var(--line);">
        <span>${divisionBadge(d)}${esc(driverName(d))} ${d.number?('#'+esc(d.number)):''}</span>
        <span class="tag ${licenseTagClass(d.licenseStatus||'Nicht ausgestellt')}">${esc(d.licenseStatus||'Nicht ausgestellt')}</span>
      </div>`).join('') : `<div style="color:var(--grey-2);font-size:13px;">Noch keine Fahrer zugeordnet.</div>`}
    </div>`;
  }).join('');
  const freeDriversCard = `<div class="panel" style="border-top:3px solid var(--gold);padding-top:16px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <div class="teamchip" style="font-size:16px;font-weight:800;"><span class="dot" style="background:var(--gold)"></span>Free Drivers</div>
        <div style="color:var(--grey-2);font-size:12px;margin-top:2px;">Noch keinem Team zugeordnet</div>
      </div>
      <div style="text-align:right;font-family:var(--mono);">
        <div style="font-size:20px;font-weight:700;">${freeDrivers.length}</div>
        <div style="font-size:10px;color:var(--grey-2);text-transform:uppercase;">Fahrer</div>
      </div>
    </div>
    <div class="sectiontitle" style="margin:14px 0 8px;">Fahrerübersicht</div>
    ${freeDrivers.length? freeDrivers.map(d=>`<div class="rowlink" onclick="go('driverform','${d.id}')" style="padding:6px 4px;display:flex;justify-content:space-between;border-bottom:1px solid var(--line);">
      <span>${divisionBadge(d)}${esc(driverName(d))} ${d.number?('#'+esc(d.number)):''}</span>
      <span class="tag ${licenseTagClass(d.licenseStatus||'Nicht ausgestellt')}">${esc(d.licenseStatus||'Nicht ausgestellt')}</span>
    </div>`).join('') : `<div style="color:var(--grey-2);font-size:13px;">Keine freien Fahrer erfasst.</div>`}
  </div>`;

  return `
  <div class="pagehead"><div><div class="eyebrow">Konstrukteure</div><h1>Teams — Saison 2026</h1></div></div>
  <div class="grid cols-3">${freeDriversCard}${cards}</div>
  `;
}

/* ============================= TRANSFERS ============================= */
function pageTransfers(){
  const rows = [...DB.transfers].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(t=>{
    const d = driverById(t.driverId);
    return `<tr>
      <td>${fmtDate(t.date)}</td>
      <td>${esc(driverName(d))}</td>
      <td>${esc(teamById(t.fromTeamId)?.name || '—')}</td>
      <td>${esc(teamById(t.toTeamId)?.name || '—')}</td>
      <td>${esc(t.note||'—')}</td>
      <td>${esc(t.status || 'Erfasst')}</td>
      <td><button class="btn small danger" onclick="deleteTransfer('${t.id}')">Löschen</button></td>
    </tr>`;
  }).join('');

  return `
  <div class="pagehead"><div><div class="eyebrow">Fahrermarkt</div><h1>Transfers</h1></div></div>

  <div class="panel">
    <h2>Neuer <b>Transfer</b></h2>
    <div class="grid cols-4">
      <div class="field"><label>Fahrer</label><select id="t_driver" onchange="onTransferDriverChange()">
        <option value="">— wählen —</option>
        ${DB.drivers.map(d=>`<option value="${d.id}">${esc(driverName(d))} (${esc(teamById(d.teamId)?.name||'ohne Team')})</option>`).join('')}
      </select></div>
      <div class="field"><label>Neues Team</label><select id="t_toTeam">${teamOptions('',false)}</select></div>
      <div class="field"><label>Datum</label><input id="t_date" type="date" value="${today()}"></div>
      <div class="field"><label>Notiz</label><input id="t_note" type="text" placeholder="z. B. Saisonwechsel 2027"></div>
    </div>
    <button class="btn primary" onclick="createTransfer()">Transfer eintragen</button>
  </div>

  <div class="panel">
    <h2>Transfer<b>historie</b></h2>
    <table><thead><tr><th>Datum</th><th>Fahrer</th><th>Von</th><th>Nach</th><th>Notiz</th><th>Status</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7"><div class="empty">Noch keine Transfers erfasst.</div></td></tr>`}</tbody></table>
  </div>
  `;
}
function onTransferDriverChange(){}
async function createTransfer(){
  const driverId = document.getElementById('t_driver').value;
  const toTeamId = document.getElementById('t_toTeam').value;
  const date = document.getElementById('t_date').value;
  const note = document.getElementById('t_note').value.trim();
  if(!driverId || !toTeamId){ alert('Bitte Fahrer und Zielteam auswählen.'); return; }
  const d = driverById(driverId);
  const fromTeamId = d.teamId;
  if(fromTeamId===toTeamId){ alert('Der Fahrer steht bereits bei diesem Team.'); return; }
  const transferId = uid();
  const transfer = {
    id: transferId,
    driverId,
    fromTeamId,
    toTeamId,
    date,
    note,
    status: 'An Tier 3 eskaliert',
    createdAt: Date.now(),
    escalationId: null
  };
  const escalation = {
    id: uid(),
    caseId: `transfer-${transferId}`,
    sourceType: 'transfer',
    sourceId: transferId,
    stw: `TR-${Math.floor(1000 + Math.random()*9000)}`,
    caseName: `Transfer ${driverName(d)}`,
    drivers: driverName(d),
    type: 'Transfer',
    reason: `Transferantrag für ${driverName(d)}: ${teamById(fromTeamId)?.name || 'Aktuelles Team'} → ${teamById(toTeamId)?.name || 'Zielteam'}.`,
    requiredSupport: 'Bestätigung durch Tier 3 und Erstellung der Finanzabwicklung für den Transfer.',
    originalSteward: AUTH.profile?.display_name || 'Steward Team',
    escalatedAt: Date.now(),
    status: 'An Tier 3 eskaliert',
    targetTier: 3,
    tier3User: 'Tier 3',
    updatedAt: Date.now(),
    feedback: '',
    transferId
  };
  transfer.escalationId = escalation.id;
  DB.transfers.push(transfer);
  DB.escalations.push(escalation);
  d.history = d.history||[]; d.history.push({ts:Date.now(), text:`Transfer eingereicht: ${teamById(fromTeamId)?.name||'—'} → ${teamById(toTeamId)?.name||'—'} · wartet auf Tier-3-Freigabe`});
  await persist.transfers();
  await persist.drivers();
  await persist.escalations();
  go('escalations-t3', escalation.id);
}
async function confirmTransferEscalation(id){
  const escalation = DB.escalations.find(item=>item.id===id); if(!escalation) return;
  const transfer = DB.transfers.find(item=>item.id===escalation.sourceId); if(!transfer) return;
  const d = driverById(transfer.driverId); if(!d) return;
  d.teamId = transfer.toTeamId;
  transfer.status = 'Bestätigt';
  transfer.approvedBy = AUTH.profile?.display_name || 'Tier 3';
  transfer.confirmedAt = Date.now();
  d.history = d.history||[]; d.history.push({ts:Date.now(), text:`Transfer bestätigt: ${teamById(transfer.fromTeamId)?.name||'—'} → ${teamById(transfer.toTeamId)?.name||'—'}`});
  DB.finance.push({
    id: uid(),
    season: DB.financeSettings?.season || '2026',
    teamId: transfer.toTeamId,
    race: 'Transfer',
    date: transfer.date || today(),
    type: 'Transfer',
    category: 'Transfer',
    description: `Transfer bestätigt: ${driverName(d)} • ${teamById(transfer.fromTeamId)?.name || '—'} → ${teamById(transfer.toTeamId)?.name || '—'}`,
    amount: 0,
    counterparty: 'Steward Office',
    status: 'Erfasst',
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  escalation.status = 'Bestätigt durch Tier 3';
  escalation.feedback = escalation.feedback || 'Transfer freigegeben. Finanzabwicklung angelegt.';
  escalation.updatedAt = Date.now();
  await persist.transfers();
  await persist.drivers();
  await persist.escalations();
  await persist.finance();
  go('escalations-t3', id);
}
async function deleteTransfer(id){
  if(!confirm('Diesen Transfer-Eintrag löschen? (Team-Zuordnung des Fahrers bleibt unverändert.)')) return;
  DB.transfers = DB.transfers.filter(t=>t.id!==id);
  await persist.transfers();
  go('transfers');
}

/* ============================= ARCHIVE ============================= */
function archiveField(label, value, multiline){
  return `<div class="field archive-field"><label>${esc(label)}</label><div class="archive-value${multiline?' multiline':''}">${multiline?nl2br(value||'—'):esc(value||'—')}</div></div>`;
}
function pageArchive(){
  const cases=DB.cases.filter(caseIsInArchive).sort((a,b)=>(b.archiveWorkflow?.updatedAt||b.createdAt||0)-(a.archiveWorkflow?.updatedAt||a.createdAt||0));
  const pending=cases.filter(c=>c.archiveWorkflow?.status==='submitted');
  const archived=cases.filter(c=>c.archiveWorkflow?.status==='archived'||c.status==='Archiviert');
  const actions=DB.caseActivityLog.slice().sort((a,b)=>(b.ts||0)-(a.ts||0));
  const deleted=DB.deletedCaseLog.slice().sort((a,b)=>(b.deletedAt||0)-(a.deletedAt||0));
  const rows=list=>list.map(c=>`<button class="archive-case-row" onclick="go('archive','${escAttr(c.id)}')"><span class="archive-case-no">${esc(c.stw||'Ohne Nummer')}</span><span class="archive-case-meta"><b>${esc(c.event||'Ohne Event')}</b><small>${esc(c.category||'Sonstiger Vorfall')} · ${esc(caseDisplayStatus(c))}</small></span><span class="archive-category-dot" style="background:${categoryColor(c.category)}"></span><span class="archive-open">Ansehen →</span></button>`).join('');
  return `<div class="pagehead"><div><div class="eyebrow">Aktenablage · Tier 2 &amp; Tier 3</div><h1>Aktenarchiv</h1><p>Nach der Unterschrift im Application Center archiviert ein Tier-3-Manager die Akte endgültig.</p></div><div class="actions"><button class="btn" onclick="go('cases')">← Alle Akten</button></div></div>
  <div class="grid cols-2 archive-workflow-stats"><div class="stat amber"><div class="n">${pending.length}</div><div class="l">Zur Archivierung eingereicht</div></div><div class="stat green"><div class="n">${archived.length}</div><div class="l">Endgültig archiviert</div></div></div>
  <div class="panel archive-intro"><h2>Abschluss mit <b>Manager-Unterschrift</b></h2><p>Tier 2 kann eine Akte einreichen. Sie bleibt bis zur Unterschrift im Application Center bearbeitbar. Nur ein Tier-3-Manager kann sie danach endgültig archivieren.</p></div>
  <div class="panel"><div class="archive-section-head"><h2>Zur Archivierung eingereicht</h2><span>${pending.length} offen</span></div><div class="archive-case-list">${rows(pending)||'<div class="empty">Keine Akten warten auf den Abschluss durch Tier 3.</div>'}</div></div>
  <div class="panel"><div class="archive-section-head"><h2>Endgültig archiviert</h2><span>${archived.length} abgelegt</span></div><div class="archive-case-list">${rows(archived)||'<div class="empty">Noch keine Akten endgültig archiviert.</div>'}</div></div>
  <div class="archive-log-grid"><section class="panel"><div class="archive-section-head"><h2>Aktionslog</h2><span>Nur ansehen</span></div><div class="archive-log">${actions.map(item=>`<div class="archive-log-row"><span class="archive-log-mark" style="background:${categoryColor(item.category)}"></span><div><b>${esc(item.stw)}</b><span>${esc(item.action)}</span><small>${fmtDateTime(item.ts)} · ${esc(item.category)}</small></div></div>`).join('')||'<div class="empty">Noch keine Aktionen protokolliert.</div>'}</div></section><section class="panel"><div class="archive-section-head"><h2>Gelöschte Akten</h2><span>Nur ansehen</span></div><div class="archive-log">${deleted.map(item=>`<div class="archive-log-row deleted"><span class="archive-log-mark"></span><div><b>${esc(item.stw||'Unbekannte Akte')}</b><span>Akte endgültig gelöscht</span><small>${fmtDateTime(item.deletedAt)} · ${esc(item.event||'Ohne Event')} · ${esc(item.deletedByName||'Tier 3')} · Tier ${esc(item.deletedByTier||3)}</small></div></div>`).join('')||'<div class="empty">Keine gelöschten Akten protokolliert.</div>'}</div></section></div>`;
}
function pageArchiveCase(id){
  const c=DB.cases.find(item=>item.id===id);
  if(!c||!caseIsInArchive(c)) return `<div class="pagehead"><div><div class="eyebrow">Aktenarchiv</div><h1>Akte nicht gefunden</h1></div><button class="btn" onclick="go('archive')">← Zum Archiv</button></div><div class="empty">Diese Akte wurde noch nicht zur Archivierung eingereicht.</div>`;
  const submitted=c.archiveWorkflow?.status==='submitted';
  const finalized=c.archiveWorkflow?.status==='archived'||c.status==='Archiviert';
  const submission=caseSubmissionFor(c.id);
  const signed=submission?.status==='signed';
  const signatureEvent=Array.isArray(submission?.history)?submission.history.slice().reverse().find(item=>['sign','signed','submitted_and_signed','direct_signature'].includes(item.action)||item.actionLabel?.includes('Unterschrift')):null;
  const driver=driverById(c.driverInvolved), affected=driverById(c.driverAffected);
  const heading=`<div class="pagehead"><div><div class="eyebrow">Aktenarchiv · ${finalized?'Endgültig abgelegt':submitted?(signed?'Unterschrieben':'Unterschrift ausstehend'):'Tier-3-Abschluss ausstehend'}</div><h1>${esc(c.stw||'Akte')}</h1></div><div class="actions">${submitted&&!signed&&currentTier()>=1?`<button class="btn primary" onclick="go('caseform','${escAttr(c.id)}')">Akte bearbeiten</button>`:''}<button class="btn" onclick="go('archive')">← Zum Archiv</button></div></div>`;
  const status=`<div class="panel archive-readonly-head"><div><span class="archive-case-no">${esc(c.stw||'—')}</span><h2>${esc(c.event||'Ohne Event')}</h2></div><span class="tag ${finalized?'archived':'invest'}">${finalized?'Archiviert':caseDisplayStatus(c)}</span></div>`;
  const signatureField=signed?`<div class="sectiontitle">Unterschrift</div><div class="grid cols-2">${archiveField('Digital unterschrieben von',signatureEvent?.actorName||submission?.assigned_to_name||submission?.requested_by_name||'—')}${archiveField('Unterschrift am',fmtDateTime(signatureEvent?.ts||submission?.updated_at||submission?.created_at))}</div>`:'';
  const detail=`<div class="panel"><div class="archive-section-head"><h2>Akteninhalt</h2><span>${submitted&&!signed?'Bearbeitung bis zur Unterschrift möglich':'Schreibgeschützt'}</span></div>
    <div class="grid cols-3">${archiveField('Saison',c.season)}${archiveField('Session',c.sessionType)}${archiveField('Zeitpunkt',c.incidentLap)}${archiveField('Kategorie',c.category)}${archiveField('Meldung durch',c.reportedBy)}${archiveField('Angelegt am',fmtDateTime(c.createdAt))}${archiveField('Zur Archivierung eingereicht',fmtDateTime(c.archiveWorkflow?.submittedAt))}</div>${signatureField}
    <div class="sectiontitle">Beteiligte</div><div class="grid cols-2">${archiveField('Beschuldigtes Team',teamById(c.teamInvolved)?.name)}${archiveField('Betroffener Fahrer',driverName(driver))}${archiveField('Geschädigtes Team',teamById(c.teamAffected)?.name)}${archiveField('Geschädigter Fahrer',driverName(affected))}</div>
    <div class="sectiontitle">Sachverhalt</div>${archiveField('Beschreibung des Vorfalls',c.description,true)}<div class="grid cols-2">${archiveField('Beweismittel',c.evidenceLink)}${archiveField('Anhörung',c.hearingHeld?'Durchgeführt':'Nicht dokumentiert')}</div>${archiveField('Untersuchung / Anmerkungen',c.investigationNotes,true)}<div class="grid cols-2">${archiveField('Regelverstoß',c.regulationBreach)}${archiveField('Präzedenzfall',c.precedent)}</div>
    <div class="sectiontitle">Entscheidung</div><div class="grid cols-2">${archiveField('Entscheidung',c.decision)}${archiveField('Strafpunkte',String(c.penaltyPoints||0))}${archiveField('Lizenzstatus',c.licenseStatusAfter)}${archiveField('Lizenzdetail',c.licenseStatusDetail)}</div>${archiveField('Begründung / Detail',c.decisionDetail,true)}</div>`;
  const archiveHistory=c.archiveWorkflow?.history?.length?`<div class="panel"><div class="archive-section-head"><h2>Archivierungsprotokoll</h2><span>Nachvollziehbar</span></div><div class="archive-log">${c.archiveWorkflow.history.slice().reverse().map(item=>`<div class="archive-log-row"><span class="archive-log-mark" style="background:${categoryColor(c.category)}"></span><div><b>${fmtDateTime(item.ts)}</b><span>${esc(({submitted:'Zur Archivierung eingereicht',archived:'Endgültig archiviert'})[item.action]||item.action)} · ${esc(item.reason)}</span><small>${esc(item.actorName||'Tier '+item.actorTier)} · Tier ${esc(item.actorTier)}</small></div></div>`).join('')}</div></div>`:'';
  const caseHistory=c.history?.length?`<div class="panel"><div class="archive-section-head"><h2>Aktenhistorie</h2><span>Nur ansehen</span></div><div class="archive-log">${c.history.slice().reverse().map(item=>`<div class="archive-log-row"><span class="archive-log-mark" style="background:${categoryColor(c.category)}"></span><div><b>${fmtDateTime(item.ts)}</b><span>${esc(item.text)}</span></div></div>`).join('')}</div></div>`:'';
  return `${heading}${status}${archiveActionPanel(c)}${detail}${archiveHistory}${caseHistory}`;
}

/* ============================= MANAGEMENT ============================= */
let MANAGE_TAB = 'cases';
function pageManage(){
  return `
  <div class="pagehead"><div><div class="eyebrow">Administration</div><h1>Verwaltung</h1></div></div>
  <div class="tabs">
    <div class="tab ${MANAGE_TAB==='cases'?'active':''}" onclick="setManageTab('cases')">Akten (${DB.cases.length})</div>
    <div class="tab ${MANAGE_TAB==='drivers'?'active':''}" onclick="setManageTab('drivers')">Fahrer (${DB.drivers.length})</div>
    <div class="tab ${MANAGE_TAB==='teams'?'active':''}" onclick="setManageTab('teams')">Teams (${DB.teams.length})</div>
    <div class="tab ${MANAGE_TAB==='transfers'?'active':''}" onclick="setManageTab('transfers')">Transfers (${DB.transfers.length})</div>
    <div class="tab ${MANAGE_TAB==='finance'?'active':''}" onclick="setManageTab('finance')">Finanzen</div>
    <div class="tab ${MANAGE_TAB==='integrations'?'active':''}" onclick="setManageTab('integrations')">Integrationen</div>
    <div class="tab ${MANAGE_TAB==='data'?'active':''}" onclick="setManageTab('data')">Daten &amp; Backup</div>
    <div class="tab ${MANAGE_TAB==='users'?'active':''}" onclick="setManageTab('users')">Benutzer &amp; Rollen</div>
    <div class="tab ${MANAGE_TAB==='esport'?'active':''}" onclick="setManageTab('esport')">CFC Esport</div>
  </div>
  <div id="manageBody"></div>
  `;
}
function setManageTab(t){
  MANAGE_TAB=t;
  document.getElementById('main').innerHTML = pageManage();
  renderManageBody();
  if(MANAGE_TAB==='integrations') renderPublicSharePanel();
}
function renderPublicSharePanel(){
  const el=document.getElementById('manageBody');
  if(!el) return;
  const panel=document.createElement('div');
  panel.className='panel';
  panel.innerHTML='<h2>Benutzerzugang</h2><p style="color:var(--grey);font-size:13.5px;">Jede Person benötigt ein persönliches Supabase-Auth-Konto. Neue Konten erhalten automatisch Tier 1; Position und höhere Rechte weist Tier 3 unter „Benutzer & Rollen“ zu.</p>';
  el.insertBefore(panel,el.firstChild);
}
function renderManageBody(){
  const el = document.getElementById('manageBody');
  if(MANAGE_TAB==='users'){ loadUserProfiles(el); return; }
  if(MANAGE_TAB==='cases'){
    el.innerHTML = `<div class="panel"><table><thead><tr><th>STW-Nr.</th><th>Event</th><th>Kategorie</th><th>Status</th><th></th></tr></thead><tbody>
      ${DB.cases.map(c=>`<tr><td class="pts">${esc(c.stw)}</td><td>${esc(c.event||'—')}</td><td>${esc(c.category||'—')}</td>
      <td><span class="tag ${statusTagClass(c.status)}">${esc(c.status)}</span></td>
      <td style="display:flex;gap:6px;"><button class="btn small" onclick="go('caseform','${c.id}')">Bearbeiten</button><button class="btn small" onclick="sendCaseDiscordNotification('${c.id}')">Discord</button><button class="btn small danger" onclick="deleteCase('${c.id}')">Löschen</button></td></tr>`).join('')
      || `<tr><td colspan="5"><div class="empty">Keine Akten vorhanden.</div></td></tr>`}
      </tbody></table></div>`;
  } else if(MANAGE_TAB==='drivers'){
    el.innerHTML = `<div class="panel"><table><thead><tr><th>Fahrer</th><th>Team</th><th>Lizenz</th><th></th></tr></thead><tbody>
      ${DB.drivers.map(d=>`<tr><td>${esc(driverName(d))}</td><td>${esc(teamById(d.teamId)?.name||'—')}</td>
      <td><span class="tag ${licenseTagClass(d.licenseStatus||'Nicht ausgestellt')}">${esc(d.licenseStatus||'Nicht ausgestellt')}</span></td>
      <td style="display:flex;gap:6px;"><button class="btn small" onclick="go('driverform','${d.id}')">Bearbeiten</button><button class="btn small danger" onclick="deleteDriver('${d.id}')">Löschen</button></td></tr>`).join('')
      || `<tr><td colspan="4"><div class="empty">Keine Fahrer vorhanden.</div></td></tr>`}
      </tbody></table></div>`;
  } else if(MANAGE_TAB==='teams'){
    el.innerHTML = `<div class="panel">
      <h2>Team <b>hinzufügen</b></h2>
      <div class="grid cols-4">
        <div class="field"><label>Name</label><input id="nt_name" type="text"></div>
        <div class="field"><label>Land</label><input id="nt_country" type="text"></div>
        <div class="field"><label>Farbe</label><input id="nt_color" type="text" placeholder="#RRGGBB" value="#c8102e"></div>
        <div class="field" style="display:flex;align-items:flex-end;"><button class="btn primary" onclick="addTeam()">Team anlegen</button></div>
      </div>
      <table><thead><tr><th>Team</th><th>Land</th><th></th></tr></thead><tbody>
      ${DB.teams.map(t=>`<tr><td><span class="teamchip"><span class="dot" style="background:${t.color}"></span>${esc(t.name)}</span></td><td>${esc(t.country||'—')}</td>
      <td><button class="btn small danger" onclick="deleteTeam('${t.id}')">Löschen</button></td></tr>`).join('')}
      </tbody></table>
      <div class="footer-note">Hinweis: Beim Löschen eines Teams bleiben zugeordnete Fahrer und Akten bestehen, verlieren aber die Teamzuordnung.</div>
      </div>`;
  } else if(MANAGE_TAB==='transfers'){
    el.innerHTML = `<div class="panel"><table><thead><tr><th>Datum</th><th>Fahrer</th><th>Von</th><th>Nach</th><th></th></tr></thead><tbody>
      ${DB.transfers.map(t=>`<tr><td>${fmtDate(t.date)}</td><td>${esc(driverName(driverById(t.driverId)))}</td>
      <td>${esc(teamById(t.fromTeamId)?.name||'—')}</td><td>${esc(teamById(t.toTeamId)?.name||'—')}</td>
      <td><button class="btn small danger" onclick="deleteTransfer('${t.id}')">Löschen</button></td></tr>`).join('')
      || `<tr><td colspan="5"><div class="empty">Keine Transfers vorhanden.</div></td></tr>`}
      </tbody></table></div>`;
  } else if(MANAGE_TAB==='finance'){
    const s=DB.financeSettings||{};
    el.innerHTML=`<div class="panel"><h2>Finanz<b>einstellungen</b></h2><div class="grid cols-4"><div class="field"><label>Saison</label><input id="fs_season" type="text" value="${esc(s.season||'2026')}"></div><div class="field"><label>Startkapital</label><input id="fs_capital" type="number" min="0" step="0.01" value="${Number(s.startingCapital||0)}"></div><div class="field"><label>Währung</label><select id="fs_currency">${selectOptions(['EUR','CHF','USD','GBP'],s.currency||'EUR')}</select></div><div class="field" style="display:flex;align-items:flex-end"><button class="btn primary" onclick="saveFinanceSettings()">Einstellungen speichern</button></div></div><p class="footer-note">Alle Beträge werden im Finanzjournal als Einnahme oder Ausgabe verbucht. Änderungen sind sofort im Dashboard sichtbar.</p></div><div class="panel"><h2>Aktuelle <b>Übersicht</b></h2><table><tbody><tr><td>Kontostand</td><td class="pts">${financeAmount(financeBalance())}</td></tr><tr><td>Buchungen</td><td class="pts">${DB.finance.length}</td></tr></tbody></table></div>`;
  } else if(MANAGE_TAB==='integrations'){
    const config=supabaseConfig(), s=DB.financeSettings||{};
    el.innerHTML=`<div class="panel"><h2>Supabase <b>Realtime</b></h2><p style="color:var(--grey);font-size:13.5px;">Trage die Projekt-URL und den öffentlichen anon-Key ein. Der gesamte Datenbestand wird danach live zwischen allen offenen Browsern synchronisiert. Für andere Geräte muss der Freigabelink aus diesem Bereich verwendet werden.</p><div class="grid cols-2"><div class="field"><label>Supabase Project URL</label><input id="sb_url" type="url" value="${esc(config.url||'')}" placeholder="https://xxxx.supabase.co"></div><div class="field"><label>Supabase anon public key</label><input id="sb_key" type="text" value="${esc(config.anonKey||'')}"></div></div><button class="btn primary" onclick="saveSupabaseSettings()">Supabase verbinden</button><span id="sb_status" class="footer-note" style="margin-left:12px;">${esc(SUPABASE.status)}</span></div><div class="panel"><h2>Discord <b>Webhooks</b></h2><p style="color:var(--grey);font-size:13.5px;">Verwende den Finanz-Webhook für Rechnungen und den Akten-Webhook für Steward-Akten. Beide können im selben oder in getrennten Kanälen liegen.</p><div class="field"><label>Finanz-Webhook URL</label><input id="discord_webhook" type="url" value="${esc(s.discordWebhookUrl||'')}" placeholder="https://discord.com/api/webhooks/…"></div><div class="field"><label>Akten-Webhook URL</label><input id="case_webhook" type="url" value="${esc(s.caseWebhookUrl||'')}" placeholder="https://discord.com/api/webhooks/…"></div><div class="field"><label>Öffentliche Website-URL</label><input id="finance_site_url" type="url" value="${esc(s.siteUrl||location.href.split('#')[0])}" placeholder="https://deine-domain.de/"></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn gold" onclick="saveFinanceSettings()">Webhooks speichern</button><button class="btn" onclick="sendDiscordTest()">Finanz-Test senden</button><button class="btn" onclick="sendCaseDiscordTest()">Akten-Test senden</button></div></div>`;
  } else if(MANAGE_TAB==='data'){
    el.innerHTML = `<div class="panel">
      <h2>Daten<b>sicherung</b></h2>
      <p style="color:var(--grey);font-size:13.5px;">Exportiere den gesamten Datenbestand als JSON-Datei oder spiele eine zuvor exportierte Sicherung wieder ein.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <button class="btn gold" onclick="exportData()">Alle Daten exportieren (.json)</button>
        <label class="btn" style="cursor:pointer;">Backup importieren
          <input type="file" accept="application/json" style="display:none;" onchange="importData(event)">
        </label>
        <button class="btn danger" onclick="resetAllData()">Alle Daten zurücksetzen</button>
      </div>
    </div>`;
  } else if(MANAGE_TAB==='esport'){
    const esportDrivers=DB.drivers.filter(driver=>driver.esportProfile);
    const setupRows=DB.esportSetups.slice().sort((a,b)=>String(a.track).localeCompare(String(b.track),'de')).map(setup=>`<tr><td>${esc(setup.track)}</td><td>${esc(setup.name||'Race Setup')}</td><td class="pts">${fmtDateTime(setup.updatedAt)}</td><td style="white-space:nowrap"><button class="btn small" onclick="go('esport-setup','${esc(setup.track)}')">Bearbeiten</button><button class="btn small danger" onclick="deleteEsportSetupFromManage('${esc(setup.track)}')">Löschen</button></td></tr>`).join('');
    const driverRows=esportDrivers.map(driver=>{const profile=esportProfile(driver);const analysisCount=Object.keys(profile.trackAnalysis||{}).length;return `<tr><td><b>${esc(driverName(driver))}</b><div style="color:var(--grey);font-size:12px;">${esc(profile.role||'Esport-Fahrer')}</div></td><td>${esc(teamById(driver.teamId)?.name||'—')}</td><td><span class="tag ${profile.status==='Aktiv'?'active':profile.status==='Pausiert'?'suspended':'open'}">${esc(profile.status||'Assessment')}</span></td><td>${analysisCount} / ${ESPORT_TRACKS.length}</td><td style="white-space:nowrap"><button class="btn small" onclick="go('esport-driverform','${driver.id}')">Bearbeiten</button><button class="btn small danger" onclick="removeEsportProfile('${driver.id}')">Esport-Profil entfernen</button></td></tr>`;}).join('');
    el.innerHTML=`<div class="panel" style="border-top:3px solid #54d9e8"><h2>CFC Esport <b>Verwaltung</b></h2><p style="color:var(--grey);font-size:13.5px;margin-top:-4px;">Dieser Bereich enthält ausschließlich Esport-Daten. Stammdaten, Coaching, Streckenanalysen und Setups können hier direkt bearbeitet werden.</p><div class="esport-status"><span class="tag">${esportDrivers.length} Fahrerprofile</span><span class="tag">${DB.esportSetups.length} Strecken-Setups</span><span class="tag">${ESPORT_TRACKS.length} Strecken verfügbar</span></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" onclick="go('esport-driverform')">+ Esport-Fahrer erfassen</button><button class="btn gold" onclick="go('esport-setup')">+ Setup bearbeiten</button><button class="btn" onclick="go('esport')">Esport-Bereich öffnen</button></div></div><div class="panel"><h2>Esport-Fahrer <b>Profile</b></h2><div style="overflow:auto"><table><thead><tr><th>Fahrer</th><th>Team</th><th>Status</th><th>Streckenanalyse</th><th></th></tr></thead><tbody>${driverRows||'<tr><td colspan="5"><div class="empty"><b>Keine Esport-Profile</b>Lege ein Profil im CFC Esport Driver Room an.</div></td></tr>'}</tbody></table></div></div><div class="panel"><h2>F1 26 <b>Strecken-Setups</b></h2><div style="overflow:auto"><table><thead><tr><th>Strecke</th><th>Setup</th><th>Zuletzt geändert</th><th></th></tr></thead><tbody>${setupRows||'<tr><td colspan="4"><div class="empty"><b>Keine Setups gespeichert</b>Öffne das F1 26 Setup Lab, um ein Strecken-Setup zu erstellen.</div></td></tr>'}</tbody></table></div></div>`;
  }
}
async function loadUserProfiles(container){
  if(Number(AUTH.profile?.access_tier)<3){ container.innerHTML='<div class="panel"><h2>Zugriff verweigert</h2></div>'; return; }
  container.innerHTML='<div class="panel"><div class="loading">Benutzerprofile werden geladen …</div></div>';
  const result=await SUPABASE.client.from('zfc_user_profiles').select('id,email,display_name,position,access_tier,access_role,created_at').order('created_at');
  if(result.error){ container.innerHTML=`<div class="panel"><h2>Profile konnten nicht geladen werden</h2><p>${esc(result.error.message)}</p></div>`; return; }
  const canAssignManager=String(AUTH.profile?.email||'').toLowerCase()==='s.barbosa.galaxy@gmail.com';
  container.innerHTML=`<div class="panel"><h2>Neues Konto <b>einladen</b></h2><p class="footer-note">Die Person erhält einen einmaligen Bestätigungslink per E-Mail und wählt nach der Bestätigung ein eigenes Passwort.</p><div class="grid cols-4"><div class="field"><label>Name</label><input id="new_user_name" autocomplete="name" required></div><div class="field"><label>E-Mail</label><input id="new_user_email" type="email" autocomplete="email" required></div><div class="field"><label>Position</label><input id="new_user_position" placeholder="z. B. Steward" required></div><div class="field"><label>Tier</label><select id="new_user_tier"><option value="1">Tier 1</option><option value="2">Tier 2</option><option value="3">Tier 3</option></select></div></div><button class="btn primary" onclick="createManagedUser()">Einladung senden</button><span id="new_user_status" class="footer-note" role="status" style="margin-left:10px"></span><p class="footer-note">Voraussetzung: Edge Function „admin-create-user“ ist deployed und mit APP_URL sowie SUPABASE_SERVICE_ROLE_KEY konfiguriert.</p></div><div class="panel"><h2>Benutzer, Tier &amp; <b>Rolle</b></h2><p class="footer-note">Tier 3 Manager erhalten Zugriff auf alle verfügbaren Seiten sowie Prozess-, Richtlinien-, HR- und Formularverwaltung. Die Vergabe dieser Zusatzrolle ist systemadministrativ.</p><div style="overflow:auto"><table><thead><tr><th>Benutzer</th><th>Position</th><th>Tier</th><th>Zusatzrolle</th><th></th></tr></thead><tbody>${result.data.map(profile=>`<tr><td><strong>${esc(profile.display_name||profile.email)}</strong><div class="footer-note">${esc(profile.email)}</div></td><td><input id="position_${profile.id}" value="${esc(profile.position||'Steward')}" aria-label="Position"></td><td><select id="tier_${profile.id}" aria-label="Tier"><option value="1" ${Number(profile.access_tier)===1?'selected':''}>Tier 1</option><option value="2" ${Number(profile.access_tier)===2?'selected':''}>Tier 2</option><option value="3" ${Number(profile.access_tier)===3?'selected':''}>Tier 3</option></select></td><td><select id="role_${profile.id}" aria-label="Zusatzrolle" ${canAssignManager?'':'disabled'}><option value="staff" ${(profile.access_role||'staff')==='staff'?'selected':''}>Mitarbeitende</option><option value="tier3_manager" ${profile.access_role==='tier3_manager'?'selected':''}>Tier 3 Manager</option></select></td><td><button class="btn small primary" onclick="saveUserProfile('${profile.id}')">Speichern</button></td></tr>`).join('')||'<tr><td colspan="5">Noch keine Benutzerprofile vorhanden.</td></tr>'}</tbody></table></div></div>`;
}
async function loadHRData(){
  if(HR.loading||currentTier()<3) return;
  if(!SUPABASE.client){ HR.error='Für HR-Daten ist eine sichere Supabase-Verbindung erforderlich.'; HR.loaded=true; if(ROUTE.page==='hr') render(); return; }
  HR.loading=true; HR.error='';
  try{
    const [profiles,staff,reviews,training,activity]=await Promise.all([
      SUPABASE.client.from('zfc_user_profiles').select('id,email,display_name,position,access_tier,access_role,created_at').order('display_name'),
      SUPABASE.client.from('zfc_hr_staff_records').select('*').order('updated_at',{ascending:false}),
      SUPABASE.client.from('zfc_hr_reviews').select('*').order('created_at',{ascending:false}),
      SUPABASE.client.from('zfc_hr_training').select('*').order('completed_on',{ascending:false}),
      SUPABASE.client.rpc('zfc_hr_activity_summary')
    ]);
    if(profiles.error) throw profiles.error;
    if(staff.error) throw staff.error;
    if(reviews.error) throw reviews.error;
    if(training.error) throw training.error;
    if(activity.error) throw activity.error;
    HR.profiles=profiles.data||[];
    HR.staffRecords=staff.data||[];
    HR.reviews=reviews.data||[];
    HR.training=training.data||[];
    HR.activity=activity.data||[];
    HR.loaded=true;
  }catch(error){
    const schemaMissing=['PGRST202','PGRST205','42P01','42883'].includes(error.code)||/could not find the table|function .* does not exist/i.test(error.message||'');
    HR.error=`HR-Daten konnten nicht geladen werden: ${error.message||error}${schemaMissing?' Bitte das aktuelle supabase_schema.sql im Supabase SQL Editor ausführen.':''}`;
    HR.loaded=false;
    console.error('HR data load failed',error);
  }finally{
    HR.loading=false;
    if(HR.refreshQueued){
      HR.refreshQueued=false;
      HR.loaded=false;
      loadHRData();
      return;
    }
    if(ROUTE.page==='hr') render();
  }
}
function scheduleHRRefresh(){
  if(currentTier()<3) return;
  if(HR.loading){ HR.refreshQueued=true; return; }
  HR.loaded=false;
  if(ROUTE.page==='hr') loadHRData();
}
const HR_ONBOARDING_STEPS=[
  ['account','Konto, Tier und Zuständigkeit geprüft'],
  ['rules','Regelwerk und Verhaltenskodex bestätigt'],
  ['tools','Zugänge und Kommunikationskanäle eingerichtet'],
  ['training','Einweisung und erforderliche Schulungen geplant'],
  ['mentor','Ansprechperson und erste Aufgaben zugewiesen']
];
const HR_OFFBOARDING_STEPS=[
  ['handover','Offene Aufgaben und Akten übergeben'],
  ['access','Zugriffe und Rollen zum Austrittsdatum prüfen'],
  ['equipment','Liga-Eigentum und Unterlagen zurückgegeben'],
  ['archive','Abschlussgespräch und Personalunterlagen dokumentiert']
];
const HR_REVIEW_TYPES=['Regelmäßiger Check-in','Leistungs- und Entwicklungsdialog','Probezeitgespräch','Rollen- / Aufgabenwechsel','Abschlussgespräch'];
function hrStaffRecord(employeeId){ return HR.staffRecords.find(record=>record.employee_id===employeeId)||null; }
function hrChecklistHtml(prefix,items,stored=[]){
  return `<div class="hr-checklist">${items.map(([id,label])=>{
    const checked=stored.find(item=>item.id===id)?.done;
    return `<label><input id="hr_${prefix}_${id}" type="checkbox" ${checked?'checked':''}><span>${esc(label)}</span></label>`;
  }).join('')}</div>`;
}
function pageHR(profileId){
  if(currentTier()<3) return '<div class="panel"><h2>Zugriff verweigert</h2><p>Der HR-Bereich ist vertraulich und nur für Tier 3 freigegeben.</p></div>';
  if(!HR.loaded&&!HR.loading) loadHRData();
  if(HR.loading||!HR.loaded&&!HR.error) return '<div class="pagehead"><div><div class="eyebrow">Tier 3 · Vertraulich</div><h1>HR <b>Staff Office</b></h1></div></div><div class="panel"><div class="loading">Personalprofile und HR-Daten werden geladen …</div></div>';
  if(HR.error) return `<div class="pagehead"><div><div class="eyebrow">Tier 3 · Vertraulich</div><h1>HR <b>Staff Office</b></h1></div></div><div class="panel"><div class="case-document-error" role="alert">${esc(HR.error)}</div><button class="btn primary" onclick="retryHRData()">Erneut laden</button></div>`;

  const selected=HR.profiles.find(profile=>profile.id===profileId);
  const statusOf=profile=>hrStaffRecord(profile.id)?.employment_status||'Nicht erfasst';
  const activeCount=HR.profiles.filter(profile=>statusOf(profile)==='Aktiv').length;
  const onboardingCount=HR.profiles.filter(profile=>statusOf(profile)==='Onboarding').length;
  const followUps=HR.reviews.filter(review=>review.follow_up_date&&review.follow_up_date<=new Date(Date.now()+30*86400000).toISOString().slice(0,10)).length;
  const expiringTraining=HR.training.filter(item=>item.status==='Abgeschlossen'&&item.expires_on&&item.expires_on<=new Date(Date.now()+30*86400000).toISOString().slice(0,10)).length;
  const profileCards=HR.profiles.map(profile=>{
    const metrics=HR.activity.find(row=>row.employee_id===profile.id)||{};
    const reviewCount=HR.reviews.filter(review=>review.employee_id===profile.id).length;
    const staff=hrStaffRecord(profile.id);
    const searchText=`${profile.display_name||''} ${profile.email||''} ${profile.position||''} ${staff?.department||''}`.toLocaleLowerCase('de').replace(/["']/g,'');
    return `<button class="hr-profile-card ${profile.id===profileId?'active':''}" data-hr-profile="${esc(searchText)}" onclick="go('hr','${profile.id}')"><strong>${esc(profile.display_name||profile.email)}</strong><span>${esc(staff?.job_title||profile.position||'Steward')} · Tier ${Number(profile.access_tier)||1}</span><small><span class="tag ${statusOf(profile)==='Aktiv'?'active':statusOf(profile)==='Nicht erfasst'?'open':''}">${esc(statusOf(profile))}</span> · ${Number(metrics.documents_created)||0} Dokumentversionen · ${reviewCount} Gespräche</small></button>`;
  }).join('');
  const directory=`<section class="panel"><div class="hr-section-heading"><div><h2>Staff-Verzeichnis</h2><p>Konten, Rollen und HR-Stammdaten · nur Tier 3</p></div><div class="actions"><span class="tag">${HR.profiles.length} Profile</span><button class="btn small" onclick="go('manage')">Konto einladen / Tier verwalten</button></div></div><div class="field hr-search"><label for="hr_profile_search">Mitarbeitende suchen</label><input id="hr_profile_search" type="search" placeholder="Name, E-Mail, Rolle oder Bereich" oninput="filterHRDirectory(this.value)"></div><div class="hr-profile-list" id="hrProfileList">${profileCards||'<div class="empty">Noch keine Mitarbeitendenkonten vorhanden. Über Verwaltung kannst du Staff einladen.</div>'}</div></section>`;
  const workflowGuide=`<section class="panel hr-workflow"><div class="hr-section-heading"><div><span class="eyebrow">HR-Arbeitsablauf</span><h2>Vom Eintritt bis zum Austritt</h2></div><span class="tag">Tier 3 · vertraulich</span></div><div class="hr-workflow-steps"><article><b>01 · Konto &amp; Stammdaten</b><span>Ein Konto unter Verwaltung einladen, danach Rolle, Status, Bereich, Startdatum und Arbeitsumfang im Staff-Profil erfassen.</span></article><article><b>02 · Onboarding</b><span>Checkliste je Mitarbeitendem abhaken und Schulungen bzw. Zertifikate mit Ablaufdatum hinterlegen.</span></article><article><b>03 · Check-ins &amp; Entwicklung</b><span>Gespräch, Zeitraum, konkrete Beispiele und Maßnahmen als Entwurf oder abgeschlossenes Review dokumentieren.</span></article><article><b>04 · Nachhalten &amp; Austritt</b><span>Folgetermine und ablaufende Nachweise prüfen. Bei Offboarding Übergabe, Zugriffsentzug und Abschluss dokumentieren.</span></article></div><p class="footer-note">Keine automatische Leistungsnote. Nur notwendige arbeitsbezogene Angaben erfassen; besonders sensible Privat- oder Gesundheitsdaten gehören nicht in HR-Notizen.</p></section>`;
  if(!selected) return `<div class="pagehead"><div><div class="eyebrow">Personal · Staff &amp; Entwicklung</div><h1>HR <b>Staff Office</b></h1><p>Personalstammdaten, Einstieg, Entwicklung und geordnete Übergaben.</p></div><button class="btn primary" onclick="go('manage')">Mitarbeitendenkonto einladen</button></div><div class="panel hr-privacy-note"><strong>VERTRAULICH · TIER 3</strong><span>Alle HR-Einträge und Systemaktivitäten bleiben Tier 3 vorbehalten. Aktivitätszahlen sind Kontext, keine Leistungsbewertung.</span></div><div class="grid cols-4 hr-metrics"><div class="stat"><div class="n">${HR.profiles.length}</div><div class="l">Konten im Verzeichnis</div></div><div class="stat green"><div class="n">${activeCount}</div><div class="l">Aktive Mitarbeitende</div></div><div class="stat"><div class="n">${onboardingCount}</div><div class="l">Im Onboarding</div></div><div class="stat ${followUps||expiringTraining?'red':''}"><div class="n">${followUps+expiringTraining}</div><div class="l">Fällige Nachverfolgungen · 30 Tage</div></div></div>${workflowGuide}${directory}`;

  const metrics=HR.activity.find(row=>row.employee_id===selected.id)||{};
  const selectedReviews=HR.reviews.filter(review=>review.employee_id===selected.id);
  const staff=hrStaffRecord(selected.id)||{};
  const selectedTraining=HR.training.filter(item=>item.employee_id===selected.id);
  if(HR.editingReviewId&&!selectedReviews.some(review=>review.id===HR.editingReviewId)) HR.editingReviewId=null;
  if(HR.editingTrainingId&&!selectedTraining.some(item=>item.id===HR.editingTrainingId)) HR.editingTrainingId=null;
  const editing=selectedReviews.find(review=>review.id===HR.editingReviewId);
  const trainingEditing=selectedTraining.find(item=>item.id===HR.editingTrainingId);
  const reviewFields=[['quality_assessment','Fachliche Qualität'],['rule_knowledge','Regel- und Prozesskenntnis'],['documentation','Sorgfalt und Dokumentation'],['communication','Kommunikation und Zusammenarbeit'],['reliability','Zuverlässigkeit und Fristen']];
  const textarea=(id,label,value='')=>`<div class="field"><label for="hr_${id}">${esc(label)}</label><textarea id="hr_${id}" rows="3">${esc(value)}</textarea></div>`;
  const checklists=`<h3>Onboarding-Checkliste</h3>${hrChecklistHtml('onboarding',HR_ONBOARDING_STEPS,staff.onboarding_checklist||[])}<h3>Offboarding-Checkliste</h3>${hrChecklistHtml('offboarding',HR_OFFBOARDING_STEPS,staff.offboarding_checklist||[])}`;
  const staffForm=`<section class="panel"><div class="hr-section-heading"><div><h2>Staff-Stammdaten</h2><p>Organisatorische Angaben, Rollenstatus und Eintritts-/Austrittsablauf.</p></div><span class="tag">${esc(staff.employment_status||'Nicht erfasst')}</span></div>
    <div class="grid cols-3"><div class="field"><label for="hr_department">Bereich / Abteilung</label><input id="hr_department" maxlength="100" value="${esc(staff.department||'')}"></div><div class="field"><label for="hr_job_title">Staff-Rolle</label><input id="hr_job_title" maxlength="120" value="${esc(staff.job_title||selected.position||'Steward')}"></div><div class="field"><label for="hr_staff_type">Mitgliedstyp</label><select id="hr_staff_type">${selectOptions(['Steward','Administration','Rennleitung','Esport','Support','Gast / befristet'],staff.staff_type||'Steward')}</select></div>
    <div class="field"><label for="hr_employment_status">Status</label><select id="hr_employment_status">${selectOptions(['Onboarding','Aktiv','Beurlaubt','Offboarding','Inaktiv'],staff.employment_status||'Onboarding')}</select></div><div class="field"><label for="hr_start_date">Eintritt / Start</label><input id="hr_start_date" type="date" value="${esc(staff.start_date||'')}"></div><div class="field"><label for="hr_end_date">Austritt (falls geplant)</label><input id="hr_end_date" type="date" value="${esc(staff.end_date||'')}"></div>
    <div class="field"><label for="hr_contract_type">Zusammenarbeitsmodell</label><select id="hr_contract_type">${selectOptions(['Freiwillig / ehrenamtlich','Teilzeit','Vollzeit','Projektbezogen','Gast / befristet'],staff.contract_type||'Freiwillig / ehrenamtlich')}</select></div><div class="field"><label for="hr_weekly_hours">Geplanter Umfang (Std./Woche)</label><input id="hr_weekly_hours" type="number" min="0" max="80" step="0.5" value="${esc(staff.weekly_hours??'')}"></div><div class="field"><label for="hr_timezone">Zeitzone / Region (optional)</label><input id="hr_timezone" maxlength="80" value="${esc(staff.timezone||'')}"></div></div>
    <div class="field"><label for="hr_skills">Fachgebiete / Qualifikationen (kommagetrennt)</label><input id="hr_skills" maxlength="1000" value="${esc((staff.skills||[]).join(', '))}" placeholder="z. B. Rennleitung, Regelwerk, Kommunikation"></div><div class="field"><label for="hr_internal_notes">Interne arbeitsbezogene Notiz</label><textarea id="hr_internal_notes" rows="3" maxlength="3000">${esc(staff.internal_notes||'')}</textarea><small>Keine Gesundheitsdaten, privaten Zugangsdaten oder unnötigen persönlichen Informationen eintragen.</small></div>
    ${checklists}<button class="btn primary" onclick="saveHRStaffRecord('${selected.id}')">Staff-Profil &amp; Checklisten speichern</button><span id="hr_staff_status" class="footer-note" role="status"></span></section>`;
  const reviewForm=`<section class="panel"><div class="hr-section-heading"><div><h2>${editing?'Gespräch bearbeiten':'Check-in / Gespräch dokumentieren'}</h2><p>Konkrete arbeitsbezogene Beispiele, Maßnahmen und Folgetermin. Keine automatische Gesamtnote.</p></div>${editing?'<button class="btn" onclick="cancelHREdit()">Abbrechen</button>':''}</div>
    <div class="grid cols-3"><div class="field"><label for="hr_review_type">Gesprächsart</label><select id="hr_review_type">${selectOptions(HR_REVIEW_TYPES,editing?.review_type||HR_REVIEW_TYPES[0])}</select></div><div class="field"><label for="hr_review_status">Ablaufstatus</label><select id="hr_review_status">${selectOptions(['Entwurf','Abgeschlossen'],editing?.review_status||'Entwurf')}</select></div><div class="field"><label for="hr_follow_up_date">Nächster Folgetermin</label><input id="hr_follow_up_date" type="date" value="${esc(editing?.follow_up_date||'')}"></div></div>
    <div class="grid cols-2"><div class="field"><label for="hr_period_start">Zeitraum von</label><input id="hr_period_start" type="date" value="${esc(editing?.period_start||'')}" required></div><div class="field"><label for="hr_period_end">Zeitraum bis</label><input id="hr_period_end" type="date" value="${esc(editing?.period_end||'')}" required></div></div>
    <div class="grid cols-2">${reviewFields.map(([key,label])=>textarea(key,label,editing?.[key]||'')).join('')}</div><div class="grid cols-2">${textarea('strengths','Stärken und positive Beiträge',editing?.strengths||'')}${textarea('development_areas','Konkrete Entwicklungsfelder',editing?.development_areas||'')}${textarea('agreed_actions','Vereinbarte nächste Schritte',editing?.agreed_actions||'')}${textarea('summary','Gesprächsnotiz / Zusammenfassung',editing?.summary||'')}</div><button class="btn primary" onclick="saveHRReview('${selected.id}')">${editing?'Änderungen speichern':'Gespräch speichern'}</button><span id="hr_review_save_status" class="footer-note" role="status"></span></section>`;
  const reviewCards=selectedReviews.map(review=>`<article class="hr-review-card"><div class="hr-section-heading"><div><span class="tag ${review.review_status==='Abgeschlossen'?'active':'open'}">${esc(review.review_status||'Abgeschlossen')}</span> <strong>${esc(review.review_type||'Mitarbeitendengespräch')}</strong><small>${fmtDate(review.period_start)} – ${fmtDate(review.period_end)} · ${esc(review.reviewer_name||'Tier 3')} · ${fmtDateTime(review.created_at)}</small></div><div class="actions"><button class="btn small gold" onclick="generateHRReviewPdf('${review.id}')">PDF</button><button class="btn small" onclick="editHRReview('${review.id}')">Bearbeiten</button><button class="btn small danger" onclick="deleteHRReview('${review.id}')">Löschen</button></div></div><div class="grid cols-2">${reviewFields.map(([key,label])=>`<div><b>${esc(label)}</b><p>${nl2br(review[key]||'—')}</p></div>`).join('')}</div><div class="grid cols-2"><div><b>Stärken</b><p>${nl2br(review.strengths||'—')}</p></div><div><b>Entwicklungsfelder</b><p>${nl2br(review.development_areas||'—')}</p></div><div><b>Nächste Schritte</b><p>${nl2br(review.agreed_actions||'—')}</p></div><div><b>Gesprächsnotiz</b><p>${nl2br(review.summary||'—')}</p></div></div>${review.follow_up_date?`<small>Folgetermin: ${fmtDate(review.follow_up_date)}</small>`:''}</article>`).join('');
  const trainingForm=`<section class="panel"><div class="hr-section-heading"><div><h2>${trainingEditing?'Nachweis bearbeiten':'Schulung / Zertifikat erfassen'}</h2><p>Kompetenzentwicklung und Nachweise mit optionalem Ablaufdatum nachhalten.</p></div>${trainingEditing?'<button class="btn" onclick="cancelHRTrainingEdit()">Abbrechen</button>':''}</div><div class="grid cols-3"><div class="field"><label for="hr_training_title">Schulung / Zertifikat</label><input id="hr_training_title" maxlength="160" value="${esc(trainingEditing?.title||'')}" required></div><div class="field"><label for="hr_training_category">Kategorie</label><select id="hr_training_category">${selectOptions(['Regelwerk','Rennleitung','Sicherheit','Datenschutz','Kommunikation','Technik / Tooling','Sonstiges'],trainingEditing?.category||'Regelwerk')}</select></div><div class="field"><label for="hr_training_provider">Anbieter / verantwortliche Stelle</label><input id="hr_training_provider" maxlength="160" value="${esc(trainingEditing?.provider||'')}"></div><div class="field"><label for="hr_training_status">Status</label><select id="hr_training_status">${selectOptions(['Geplant','In Bearbeitung','Abgeschlossen'],trainingEditing?.status||'Abgeschlossen')}</select></div><div class="field"><label for="hr_training_completed">Abschluss / geplanter Termin</label><input id="hr_training_completed" type="date" value="${esc(trainingEditing?.completed_on||today())}" required></div><div class="field"><label for="hr_training_expires">Gültig bis (optional)</label><input id="hr_training_expires" type="date" value="${esc(trainingEditing?.expires_on||'')}"></div></div>${textarea('training_notes','Notiz / nächster Schritt',trainingEditing?.notes||'')}<button class="btn primary" onclick="saveHRTraining('${selected.id}')">${trainingEditing?'Nachweis aktualisieren':'Nachweis speichern'}</button><span id="hr_training_status_message" class="footer-note" role="status"></span></section>`;
  const trainingRows=selectedTraining.map(item=>`<tr><td><strong>${esc(item.title)}</strong><small>${esc(item.provider||'Ohne Anbieter')}</small></td><td>${esc(item.category)}</td><td>${fmtDate(item.completed_on)}</td><td>${item.expires_on?fmtDate(item.expires_on):'Ohne Ablauf'}</td><td><span class="tag ${item.status==='Abgeschlossen'?'active':'open'}">${esc(item.status)}</span></td><td><button class="btn small" onclick="editHRTraining('${item.id}')">Bearbeiten</button> <button class="btn small danger" onclick="deleteHRTraining('${item.id}')">Löschen</button></td></tr>`).join('');
  return `<div class="pagehead"><div><div class="eyebrow">Personal · vertrauliche Staff-Akte</div><h1>HR <b>${esc(selected.display_name||selected.email)}</b></h1><p>${esc(staff.job_title||selected.position||'Steward')} · ${esc(staff.department||'Bereich nicht erfasst')} · Tier ${Number(selected.access_tier)||1}</p></div><div class="actions"><button class="btn" onclick="go('hr')">Staff-Verzeichnis</button><button class="btn" onclick="go('manage')">Konto &amp; Tier verwalten</button></div></div>
    <div class="panel hr-privacy-note"><strong>VERTRAULICH · TIER 3</strong><span>HR-Daten werden nicht im allgemeinen App-State gespeichert. Nur notwendige arbeitsbezogene Angaben erfassen; keine Gesundheitsdaten oder privaten Zugangsdaten.</span></div>${directory}
    <section class="panel"><div class="hr-section-heading"><div><h2>Arbeitskontext</h2><p>${esc(selected.email)} · Konto seit ${fmtDate(String(selected.created_at||'').slice(0,10))}</p></div><span class="tag">${selectedReviews.length} Gespräche · ${selectedTraining.length} Nachweise</span></div><div class="grid cols-4 hr-metrics"><div class="stat"><div class="n">${Number(metrics.documents_created)||0}</div><div class="l">Dokumentversionen erstellt</div></div><div class="stat"><div class="n">${Number(metrics.draft_documents)||0}</div><div class="l">Aktuelle Entwürfe</div></div><div class="stat"><div class="n">${Number(metrics.returned_documents)||0}</div><div class="l">Zur Ergänzung zurückgegeben</div></div><div class="stat"><div class="n">${Number(metrics.reviews_completed)||0}</div><div class="l">Dokumentenprüfungen</div></div></div><p class="footer-note">Systemkennzahlen zeigen dokumentierte Ereignisse, nicht Qualität oder vollständige Arbeitsleistung.</p></section>
    ${staffForm}<section class="panel"><div class="hr-section-heading"><div><h2>Schulungen &amp; Nachweise</h2><p>${selectedTraining.length} Einträge · Ablaufdaten und Status im Blick behalten.</p></div></div><div class="table-scroll"><table><thead><tr><th>Nachweis</th><th>Bereich</th><th>Abschluss</th><th>Gültig bis</th><th>Status</th><th></th></tr></thead><tbody>${trainingRows||'<tr><td colspan="6"><div class="empty">Noch keine Schulungen oder Zertifikate erfasst.</div></td></tr>'}</tbody></table></div></section>${trainingForm}
    ${reviewForm}<section class="panel"><div class="hr-section-heading"><h2>Check-ins &amp; Gesprächshistorie</h2><span>${selectedReviews.length} Einträge</span></div>${reviewCards||'<div class="empty">Noch keine Gespräche dokumentiert. Starte mit einem regelmäßigen Check-in.</div>'}</section>`;
}
function filterHRDirectory(query){
  const normalized=String(query||'').trim().toLocaleLowerCase('de');
  document.querySelectorAll('[data-hr-profile]').forEach(card=>{ card.hidden=!card.dataset.hrProfile.includes(normalized); });
}
function retryHRData(){ HR.loaded=false; HR.error=''; loadHRData(); }
function cancelHREdit(){ HR.editingReviewId=null; render(); }
function editHRReview(reviewId){ HR.editingReviewId=reviewId; render(); }
async function saveHRStaffRecord(employeeId){
  if(currentTier()<3) return;
  const value=id=>document.getElementById(`hr_${id}`)?.value.trim()||'';
  const status=document.getElementById('hr_staff_status');
  const weeklyHours=value('weekly_hours');
  const employmentStatus=value('employment_status')||'Onboarding';
  const collectChecklist=(type,items)=>items.map(([id,label])=>({id,label,done:!!document.getElementById(`hr_${type}_${id}`)?.checked}));
  const payload={
    employee_id:employeeId,department:value('department'),job_title:value('job_title'),
    staff_type:value('staff_type')||'Steward',employment_status:employmentStatus,
    contract_type:value('contract_type')||'Freiwillig / ehrenamtlich',
    start_date:value('start_date')||null,end_date:value('end_date')||null,
    weekly_hours:weeklyHours===''?null:Number(weeklyHours),timezone:value('timezone'),
    skills:value('skills').split(',').map(skill=>skill.trim()).filter(Boolean),
    internal_notes:value('internal_notes'),
    onboarding_checklist:collectChecklist('onboarding',HR_ONBOARDING_STEPS),
    offboarding_checklist:collectChecklist('offboarding',HR_OFFBOARDING_STEPS)
  };
  if(payload.weekly_hours!==null&&(!Number.isFinite(payload.weekly_hours)||payload.weekly_hours<0||payload.weekly_hours>80)){
    if(status) status.textContent='Der Wochenumfang muss zwischen 0 und 80 Stunden liegen.';
    return;
  }
  if(payload.start_date&&payload.end_date&&payload.end_date<payload.start_date){
    if(status) status.textContent='Das Austrittsdatum darf nicht vor dem Eintrittsdatum liegen.';
    return;
  }
  if(status) status.textContent='Staff-Profil wird gespeichert …';
  const {data,error}=await SUPABASE.client.from('zfc_hr_staff_records').upsert(payload,{onConflict:'employee_id'}).select('*').single();
  if(error){
    if(status) status.textContent=`Staff-Profil konnte nicht gespeichert werden: ${error.message}`;
    console.error('HR staff record save failed',error);
    return;
  }
  const index=HR.staffRecords.findIndex(record=>record.employee_id===employeeId);
  if(index<0) HR.staffRecords.push(data); else HR.staffRecords[index]=data;
  HR.loaded=true;
  render();
  showAccessNotice('Staff-Stammdaten und Checkliste gespeichert.');
}
async function saveHRReview(employeeId){
  if(currentTier()<3) return;
  const value=id=>document.getElementById(`hr_${id}`)?.value.trim()||'';
  const status=document.getElementById('hr_review_save_status');
  const payload={
    employee_id:employeeId,period_start:value('period_start'),period_end:value('period_end'),
    review_type:value('review_type')||HR_REVIEW_TYPES[0],
    review_status:value('review_status')||'Entwurf',
    quality_assessment:value('quality_assessment'),rule_knowledge:value('rule_knowledge'),
    documentation:value('documentation'),communication:value('communication'),reliability:value('reliability'),
    strengths:value('strengths'),development_areas:value('development_areas'),
    agreed_actions:value('agreed_actions'),summary:value('summary'),follow_up_date:value('follow_up_date')||null
  };
  if(!payload.period_start||!payload.period_end){
    if(status) status.textContent='Bitte Beginn und Ende des Gesprächszeitraums eintragen.';
    return;
  }
  const reviewTextFields=['quality_assessment','rule_knowledge','documentation','communication','reliability','strengths','development_areas','agreed_actions','summary'];
  if(payload.review_status==='Abgeschlossen'&&reviewTextFields.some(key=>!payload[key])){
    if(status) status.textContent='Für den Abschluss bitte alle Reflexions- und Maßnahmenfelder ausfüllen. Alternativ als Entwurf speichern.';
    return;
  }
  if(payload.period_end<payload.period_start){ if(status) status.textContent='Das Ende des Beurteilungszeitraums muss nach dessen Beginn liegen.'; return; }
  try{
    const query=HR.editingReviewId
      ?SUPABASE.client.from('zfc_hr_reviews').update(payload).eq('id',HR.editingReviewId)
      :SUPABASE.client.from('zfc_hr_reviews').insert(payload);
    const result=await query.select('*').single();
    if(result.error) throw result.error;
    const index=HR.reviews.findIndex(review=>review.id===result.data.id);
    if(index>=0) HR.reviews[index]=result.data; else HR.reviews.unshift(result.data);
    HR.editingReviewId=null;
    HR.loaded=true;
    render();
    showAccessNotice('Vertrauliche HR-Beurteilung gespeichert.');
  }catch(error){
    if(status) status.textContent=`Beurteilung konnte nicht gespeichert werden: ${error.message||error}`;
    console.error('HR review save failed',error);
  }
}
function editHRTraining(trainingId){ HR.editingTrainingId=trainingId; render(); }
function cancelHRTrainingEdit(){ HR.editingTrainingId=null; render(); }
async function saveHRTraining(employeeId){
  if(currentTier()<3) return;
  const value=id=>document.getElementById(`hr_training_${id}`)?.value.trim()||'';
  const status=document.getElementById('hr_training_status_message');
  const payload={
    employee_id:employeeId,title:value('title'),category:value('category')||'Regelwerk',
    provider:value('provider'),status:value('status')||'Abgeschlossen',
    completed_on:value('completed'),expires_on:value('expires')||null,
    notes:document.getElementById('hr_training_notes')?.value.trim()||''
  };
  if(!payload.title||!payload.completed_on){
    if(status) status.textContent='Bitte Titel und Abschluss- bzw. geplanten Termin eintragen.';
    return;
  }
  if(payload.expires_on&&payload.expires_on<payload.completed_on){
    if(status) status.textContent='Das Gültigkeitsende darf nicht vor dem Abschlussdatum liegen.';
    return;
  }
  const query=HR.editingTrainingId
    ?SUPABASE.client.from('zfc_hr_training').update(payload).eq('id',HR.editingTrainingId)
    :SUPABASE.client.from('zfc_hr_training').insert(payload);
  const {data,error}=await query.select('*').single();
  if(error){
    if(status) status.textContent=`Nachweis konnte nicht gespeichert werden: ${error.message}`;
    console.error('HR training save failed',error);
    return;
  }
  const index=HR.training.findIndex(item=>item.id===data.id);
  if(index<0) HR.training.unshift(data); else HR.training[index]=data;
  HR.editingTrainingId=null;
  HR.loaded=true;
  render();
  showAccessNotice('Schulung / Nachweis gespeichert.');
}
async function deleteHRTraining(trainingId){
  if(currentTier()<3||!confirm('Diesen Schulungs- oder Zertifikatsnachweis endgültig löschen?')) return;
  const {error}=await SUPABASE.client.from('zfc_hr_training').delete().eq('id',trainingId);
  if(error){ showAccessNotice(`Nachweis konnte nicht gelöscht werden: ${error.message}`); return; }
  HR.training=HR.training.filter(item=>item.id!==trainingId);
  if(HR.editingTrainingId===trainingId) HR.editingTrainingId=null;
  render();
}
async function deleteHRReview(reviewId){
  if(currentTier()<3||!confirm('Diese HR-Beurteilung endgültig löschen?')) return;
  const result=await SUPABASE.client.from('zfc_hr_reviews').delete().eq('id',reviewId);
  if(result.error){ showAccessNotice(`Beurteilung konnte nicht gelöscht werden: ${result.error.message}`); return; }
  HR.reviews=HR.reviews.filter(review=>review.id!==reviewId);
  if(HR.editingReviewId===reviewId) HR.editingReviewId=null;
  render();
}
function generateHRReviewPdf(reviewId){
  if(currentTier()<3){ showAccessNotice('HR-Berichte sind vertraulich und nur für Tier 3 freigegeben.'); return; }
  const review=HR.reviews.find(item=>item.id===reviewId), employee=HR.profiles.find(item=>item.id===review?.employee_id);
  if(!review||!employee){ showAccessNotice('Beurteilung oder Profil nicht gefunden.'); return; }
  if(!window.jspdf?.jsPDF){ showAccessNotice('PDF-Engine nicht verfügbar. Bitte Seite neu laden.'); return; }
  const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const left=18,right=192; let y=18;
  pdf.setFont('helvetica','bold'); pdf.setFontSize(18); pdf.setTextColor(200,16,46); pdf.text('ZFC RACING · HR',left,y);
  pdf.setFontSize(9); pdf.setTextColor(70,70,70); pdf.text('VERTRAULICH · NUR FÜR TIER 3',right,y,{align:'right'});
  y+=12; pdf.setFontSize(15); pdf.setTextColor(20,20,20); pdf.text('Mitarbeitendenbeurteilung',left,y); y+=8;
  const addSection=(heading,text)=>{
    if(y>265){ pdf.addPage(); y=20; }
    pdf.setFont('helvetica','bold'); pdf.setFontSize(11); pdf.setTextColor(163,131,27); pdf.text(heading,left,y); y+=6;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(10); pdf.setTextColor(30,30,30);
    const lines=pdf.splitTextToSize(String(text||'—'),right-left);
    for(const line of lines){ if(y>278){ pdf.addPage(); y=20; } pdf.text(line,left,y); y+=5; }
    y+=3;
  };
  addSection('Mitarbeitendenprofil',`${employee.display_name||employee.email} · ${employee.position||'Steward'} · Tier ${employee.access_tier}`);
  addSection('Gesprächsart / Status',`${review.review_type||'Check-in'} · ${review.review_status||'Abgeschlossen'}`);
  addSection('Beurteilungszeitraum',`${fmtDate(review.period_start)} bis ${fmtDate(review.period_end)}`);
  addSection('Fachliche Qualität',review.quality_assessment);
  addSection('Regel- und Prozesskenntnis',review.rule_knowledge);
  addSection('Sorgfalt und Dokumentation',review.documentation);
  addSection('Kommunikation und Zusammenarbeit',review.communication);
  addSection('Zuverlässigkeit und Fristen',review.reliability);
  addSection('Stärken und positive Beiträge',review.strengths);
  addSection('Konkrete Entwicklungsfelder',review.development_areas);
  addSection('Vereinbarte nächste Schritte',review.agreed_actions);
  addSection('Zusammenfassung',review.summary);
  if(review.follow_up_date) addSection('Vereinbarter Folgetermin',fmtDate(review.follow_up_date));
  addSection('Erstellt von',`${review.reviewer_name||'Tier 3'} · ${fmtDateTime(review.created_at)}`);
  pdf.save(`HR-Beurteilung-${String(employee.display_name||employee.email).replace(/[^a-z0-9-]+/gi,'-')}-${review.period_start}.pdf`);
}
async function createManagedUser(){
  const status=document.getElementById('new_user_status');
  const payload={email:document.getElementById('new_user_email')?.value.trim(),displayName:document.getElementById('new_user_name')?.value.trim(),position:document.getElementById('new_user_position')?.value.trim(),accessTier:Number(document.getElementById('new_user_tier')?.value||1)};
  if(!payload.email||!payload.displayName||!payload.position){ if(status) status.textContent='Name, E-Mail und Position sind erforderlich.'; return; }
  if(status) status.textContent='Einladung wird gesendet …';
  const {data,error}=await SUPABASE.client.functions.invoke('admin-create-user',{body:payload});
  if(error){ if(status) status.textContent=`Einladung fehlgeschlagen: ${error.message}`; return; }
  await loadUserProfiles(document.getElementById('manageBody'));
  const refreshedStatus=document.getElementById('new_user_status');
  if(refreshedStatus) refreshedStatus.textContent=`Einladung an ${data.user.email} gesendet.`;
}
function pageSetPassword(){
  return `<div class="pagehead"><div><div class="eyebrow">Einladung bestätigt</div><h1>Eigenes Passwort setzen</h1></div></div><div class="panel"><h2>Passwort <b>festlegen</b></h2><p>Wähle ein persönliches Passwort für dein Konto.</p><div class="grid cols-2"><div class="field"><label>Neues Passwort</label><input id="invite_password" type="password" autocomplete="new-password" minlength="12" required></div><div class="field"><label>Passwort wiederholen</label><input id="invite_password_confirm" type="password" autocomplete="new-password" minlength="12" required></div></div><p id="invite_password_status" class="footer-note" role="status"></p><button class="btn primary" onclick="saveInvitedPassword()">Passwort speichern</button></div>`;
}
async function saveInvitedPassword(){
  const password=document.getElementById('invite_password')?.value||'';
  const confirmation=document.getElementById('invite_password_confirm')?.value||'';
  const status=document.getElementById('invite_password_status');
  if(password.length<12){ if(status) status.textContent='Das Passwort muss mindestens 12 Zeichen lang sein.'; return; }
  if(password!==confirmation){ if(status) status.textContent='Die Passwörter stimmen nicht überein.'; return; }
  const {error}=await SUPABASE.client.auth.updateUser({password});
  if(error){ if(status) status.textContent=`Passwort konnte nicht gespeichert werden: ${error.message}`; return; }
  const url=new URL(location.href); url.searchParams.delete('flow');
  history.replaceState(null,'',url.pathname+url.search+'#dashboard');
  go('dashboard');
}
async function saveUserProfile(id){
  const position=document.getElementById(`position_${id}`)?.value.trim()||'Steward';
  const access_tier=Number(document.getElementById(`tier_${id}`)?.value||1);
  const selectedRole=document.getElementById(`role_${id}`)?.value||'staff';
  const access_role=access_tier===3?selectedRole:'staff';
  const canAssignManager=String(AUTH.profile?.email||'').toLowerCase()==='s.barbosa.galaxy@gmail.com';
  if(access_role==='tier3_manager'&&!canAssignManager){ alert('Nur die Systemadministration darf die Tier-3-Manager-Rolle vergeben.'); return; }
  if(access_role==='tier3_manager'&&access_tier!==3){ alert('Tier 3 Manager setzt Tier 3 voraus.'); return; }
  const result=await SUPABASE.client.from('zfc_user_profiles').update({position,access_tier,access_role,updated_at:new Date().toISOString()}).eq('id',id);
  if(result.error){ alert(`Profil konnte nicht gespeichert werden: ${result.error.message}`); return; }
  if(id===AUTH.profile.id){ AUTH.profile={...AUTH.profile,position,access_tier,access_role}; renderAccountBadge(); }
  alert('Benutzerprofil gespeichert.');
  render();
}
function removeEsportProfile(id){
  const driver=driverById(id); if(!driver || !confirm(`Esport-Profil von ${driverName(driver)} entfernen? Die normale Fahrerakte bleibt erhalten.`)) return;
  delete driver.esportProfile; persist.drivers(); render();
}
function deleteEsportSetupFromManage(track){
  if(!confirm(`Setup für ${track} löschen?`)) return;
  DB.esportSetups=DB.esportSetups.filter(setup=>setup.track!==track); persist.esportSetups(); render();
}
async function saveFinanceSettings(){
  DB.financeSettings={...DB.financeSettings,season:document.getElementById('fs_season')?.value||DB.financeSettings.season,startingCapital:Number(document.getElementById('fs_capital')?.value||0),currency:document.getElementById('fs_currency')?.value||DB.financeSettings.currency,discordWebhookUrl:document.getElementById('discord_webhook')?.value||DB.financeSettings.discordWebhookUrl||'',caseWebhookUrl:document.getElementById('case_webhook')?.value||DB.financeSettings.caseWebhookUrl||'',siteUrl:document.getElementById('finance_site_url')?.value.trim()||DB.financeSettings.siteUrl||location.href.split('#')[0]};
  await persist.financeSettings();
  if(SUPABASE.client) await SUPABASE.client.from('zfc_finance_settings').upsert({id:'00000000-0000-0000-0000-000000000001',season:DB.financeSettings.season,starting_capital:DB.financeSettings.startingCapital,currency:DB.financeSettings.currency,discord_webhook_url:DB.financeSettings.discordWebhookUrl,case_webhook_url:DB.financeSettings.caseWebhookUrl,site_url:DB.financeSettings.siteUrl,updated_at:new Date().toISOString()});
  alert('Finanzeinstellungen gespeichert.'); render();
}
async function saveSupabaseSettings(){
  const config={url:document.getElementById('sb_url').value.trim().replace(/\/$/,''),anonKey:document.getElementById('sb_key').value.trim()};
  if(SUPABASE.channel && SUPABASE.client) await SUPABASE.client.removeChannel(SUPABASE.channel);
  SUPABASE.channel=null;
  SUPABASE.client=null;
  saveKey(KEYS.supabase,config); await initSupabase(); alert(SUPABASE.client?'Supabase verbunden.':'Verbindung konnte nicht aufgebaut werden.'); render();
}
async function copyPublicShareUrl(){
  const url=publicShareUrl();
  if(!url){ alert('Bitte zuerst Supabase verbinden.'); return; }
  await navigator.clipboard.writeText(url); alert('Öffentlicher Team-Link wurde kopiert.');
}
function openPublicShareUrl(){
  const url=publicShareUrl();
  if(!url){ alert('Bitte zuerst Supabase verbinden.'); return; }
  window.open(url,'_blank','noopener');
}
function createPublicQr(){
  const url=publicShareUrl(), target=document.getElementById('public_qr');
  if(!url){ alert('Bitte zuerst Supabase verbinden.'); return; }
  if(!window.QRCode || !target){ alert('QR-Code-Bibliothek konnte nicht geladen werden.'); return; }
  target.innerHTML=''; const canvas=document.createElement('canvas'); target.appendChild(canvas); QRCode.toCanvas(canvas,url,{width:220,margin:2},error=>{ if(error) target.textContent='QR-Code konnte nicht erzeugt werden.'; });
}
async function sendDiscordTest(){
  const webhook=document.getElementById('discord_webhook')?.value.trim()||DB.financeSettings.discordWebhookUrl;
  if(!webhook){ alert('Bitte zuerst eine Discord-Webhook-URL eintragen.'); return; }
  try{ const response=await fetch(webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'ZFC Racing Office',content:'✅ Testnachricht aus dem ZFC Racing Stewards Office.'})}); if(!response.ok) throw new Error('HTTP '+response.status); alert('Testnachricht wurde an Discord gesendet.'); }
  catch(error){ alert('Discord konnte nicht erreicht werden. Prüfe Webhook und Browser-Konsole.'); }
}
async function sendCaseDiscordTest(){
  const webhook=document.getElementById('case_webhook')?.value.trim()||DB.financeSettings.caseWebhookUrl;
  if(!webhook){ alert('Bitte zuerst einen Akten-Webhook eintragen.'); return; }
  try{ const response=await fetch(webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'ZFC Racing Stewards',content:'Testnachricht für Steward-Akten aus dem ZFC Racing Office.'})}); if(!response.ok) throw new Error('HTTP '+response.status); alert('Akten-Testnachricht wurde gesendet.'); }
  catch(error){ alert('Akten-Webhook konnte nicht erreicht werden.'); }
}
async function addTeam(){
  const name = document.getElementById('nt_name').value.trim();
  const country = document.getElementById('nt_country').value.trim();
  const color = document.getElementById('nt_color').value.trim() || '#c8102e';
  if(!name){ alert('Bitte einen Teamnamen angeben.'); return; }
  DB.teams.push({id: uid(), name, country, color});
  await persist.teams();
  renderManageBody();
}
async function deleteTeam(id){
  if(!confirm('Team wirklich löschen?')) return;
  DB.teams = DB.teams.filter(t=>t.id!==id);
  await persist.teams();
  renderManageBody();
}
function exportData(){
  const payload = { exportedAt: new Date().toISOString(), teams: DB.teams, drivers: DB.drivers, cases: DB.cases, transfers: DB.transfers, finance: DB.finance, financeSettings: DB.financeSettings, caseActivityLog: DB.caseActivityLog, deletedCaseLog: DB.deletedCaseLog };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `zfc-racing-backup-${today()}.json`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function importData(evt){
  const file = evt.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = async ()=>{
    try{
      const data = JSON.parse(reader.result);
      if(!confirm('Import überschreibt alle aktuellen Daten. Fortfahren?')) return;
      DB.teams = data.teams || DB.teams;
      DB.drivers = data.drivers || [];
      DB.cases = data.cases || [];
      DB.transfers = data.transfers || [];
      DB.finance = data.finance || [];
      DB.financeSettings = data.financeSettings || DB.financeSettings;
      DB.caseActivityLog = data.caseActivityLog || [];
      DB.deletedCaseLog = data.deletedCaseLog || [];
      await persist.teams(); await persist.drivers(); await persist.cases(); await persist.transfers(); await persist.finance(); await persist.financeSettings(); await persist.caseActivityLog(); await persist.deletedCaseLog();
      alert('Import erfolgreich.');
      go('dashboard');
    }catch(e){ alert('Ungültige Backup-Datei.'); }
  };
  reader.readAsText(file);
}
async function resetAllData(){
  if(!confirm('WARNUNG: Dies löscht alle Akten, Fahrer, Teams und Transfers unwiderruflich. Fortfahren?')) return;
  if(!confirm('Bist du dir absolut sicher? Dieser Vorgang kann nicht rückgängig gemacht werden.')) return;
  DB.teams = defaultTeams(); DB.drivers = []; DB.cases = []; DB.transfers = []; DB.finance = []; DB.caseActivityLog = []; DB.deletedCaseLog = []; DB.financeSettings = {season:'2026',startingCapital:0,currency:'EUR',discordWebhookUrl:'',caseWebhookUrl:''};
  await persist.teams(); await persist.drivers(); await persist.cases(); await persist.transfers(); await persist.finance(); await persist.financeSettings(); await persist.caseActivityLog(); await persist.deletedCaseLog();
  go('dashboard');
}

/* ============================= PRINT: FIA REPORT & LICENSE ============================= */
function printDoc(html){
  document.getElementById('printArea').innerHTML = html;
  document.body.classList.add('printing');
  setTimeout(()=>{ window.print(); }, 950);
}
window.onafterprint = ()=> document.body.classList.remove('printing');

function signatureHtml(name, role){
  const cleanName = String(name||'').trim();
  if(!cleanName) return '';
  let seed = 0;
  for(let index=0; index<cleanName.length; index++) seed = (seed * 31 + cleanName.charCodeAt(index)) >>> 0;
  const initials = cleanName.split(/\s+/).filter(Boolean).map(part=>part[0]).join('').slice(0,2).toUpperCase();
  const angle = (seed % 9) - 4;
  const width = 136 + (seed % 28);
  const wave = 16 + (seed % 10);
  const flourish = 146 + (seed % 22);
  const path = `M8 36 C18 ${18-wave/3} 24 ${42+wave/4} 34 ${27-wave/4} S48 ${12+wave/3} 55 31 C${63+seed%7} 43 ${68+seed%11} 9 ${76+seed%9} 28 S${91+seed%8} ${43-wave/3} ${99+seed%7} 22 C${108+seed%6} 5 ${110+seed%10} 41 ${118+seed%8} 29 S${132+seed%7} 15 ${138+seed%6} 28 C${flourish-8} 40 ${flourish} 18 ${width} 23`;
  return `<div class="sigbox"><div class="signature-animation" aria-label="Unterschrift ${esc(cleanName)}"><svg class="signature-mark" viewBox="0 0 180 50" role="img" aria-hidden="true" style="transform:rotate(${angle}deg) scaleX(${(width/150).toFixed(2)});"><text x="8" y="29">${esc(initials)}</text><path d="${path}"/></svg></div><div class="sigline">${esc(cleanName)}<br>${esc(role)}</div></div>`;
}

function printCaseReport(id){
  const c = DB.cases.find(x=>x.id===id); if(!c) return;
  const ti = teamById(c.teamInvolved), di = driverById(c.driverInvolved);
  const ta = teamById(c.teamAffected), da = driverById(c.driverAffected);
  const html = `
  <div class="doc">
    <div class="doc-head">
      <div><div class="t1">ZFC <span>RACING</span></div><div class="t2">Official Document — Sportkommissare</div></div>
      <div><div class="stw">${esc(c.stw)}</div><div class="stwl">Aktennummer</div></div>
    </div>
    <p style="font-size:12px;color:#666;">${esc(c.event||'—')} · ${esc(c.sessionType||'—')} · Saison ${esc(c.season||'—')} · Status ${esc(c.status||'—')} · Erstellt am ${fmtDateTime(c.createdAt)} · Zuletzt geändert am ${fmtDateTime(c.updatedAt||c.createdAt)}</p>

    <h3>1. Beteiligte</h3>
    <table>
      <tr><td class="k">Betroffenes Team</td><td>${esc(ti?.name || '—')}</td></tr>
      <tr><td class="k">Betroffener Fahrer</td><td>${esc(driverName(di))} ${di?.number? '(#'+esc(di.number)+')':''}</td></tr>
      <tr><td class="k">Geschädigtes Team</td><td>${esc(ta?.name || '—')}</td></tr>
      <tr><td class="k">Geschädigter Fahrer</td><td>${esc(driverName(da)) || '—'}</td></tr>
      <tr><td class="k">Meldung durch</td><td>${esc(c.reportedBy||'—')}</td></tr>
      <tr><td class="k">Zeitpunkt des Vorfalls</td><td>${esc(c.incidentLap||'—')}</td></tr>
      <tr><td class="k">Kategorie</td><td>${esc(c.category||'—')}</td></tr>
    </table>

    <h3>2. Beschreibung des Vorfalls</h3>
    <p>${nl2br(c.description) || '—'}</p>

    <h3>3. Klarer Regelverstoß</h3>
    <p>${esc(c.regulationBreach) || '—'}</p>
    ${c.precedent? `<p style="color:#777;font-size:12px;">Vergleichbarer Fall: ${esc(c.precedent)}</p>`:''}

    <h3>4. Untersuchung</h3>
    <p>Anhörung der Beteiligten: <b>${c.hearingHeld? 'Ja':'Nein'}</b></p>
    <p>${nl2br(c.investigationNotes) || '—'}</p>
    ${c.evidenceLink? `<p style="font-size:12px;color:#777;">Beweismittel: ${esc(c.evidenceLink)}</p>`:''}

    <h3>5. Entscheidung der Sportkommissare</h3>
    <table>
      <tr><td class="k">Entscheidung</td><td><b>${esc(c.decision||'—')}</b></td></tr>
      <tr><td class="k">Strafpunkte</td><td>${esc(c.penaltyPoints||0)}</td></tr>
    </table>
    <p>${nl2br(c.decisionDetail) || '—'}</p>

    <h3>6. Status der Fahrlizenz</h3>
    <p><span class="stampline">${esc(c.licenseStatusAfter || 'Bleibt aktiv')}</span>${c.licenseStatusDetail? '  — '+esc(c.licenseStatusDetail):''}</p>
    <h3>7. Schriftliche Verwarnungen</h3>
    ${c.warningDocuments?.length? c.warningDocuments.map(warning=>`<table><tr><td class="k">Datum</td><td>${esc(warning.createdAt||'—')}</td></tr><tr><td class="k">Kategorie</td><td>${esc(warning.category)}</td></tr><tr><td class="k">Fahrer</td><td>${esc(warning.driverName||'—')}</td></tr></table><p>${nl2br(warning.text)||'—'}</p>`).join(''):'<p>Keine schriftliche Verwarnung abgelegt.</p>'}

    <div class="sig">
      ${signatureHtml(c.stewardChairman,'Vorsitzender Steward')}
      ${signatureHtml(c.steward2,'Steward')}
      ${signatureHtml(c.steward3,'Steward')}
    </div>

    <div class="foot">ZFC RACING STEWARD-SYSTEM // Automatisch generiert am ${fmtDateTime(Date.now())} // Aktenstatus: ${esc(c.status)}</div>
  </div>`;
  printDoc(html);
}

function printProcessWorkflowReport(id){
  const c=DB.cases.find(item=>item.id===id);
  if(!c?.processCode){ showAccessNotice('Für diesen Vorgang ist kein Prozessbericht verfügbar.'); return; }
  const workflow=c.processWorkflow||{};
  const entries=workflow.history||[];
  const last=entries[entries.length-1];
  const reportTitle={
    created:'Vorgangsaufnahme',
    submit_tier2:'Übergabebericht an Tier 2',
    escalate_t3:'07b-Eskalierungsbericht',
    approve_t2:'Tier-2-Prüfbericht',
    approve_t3:'Tier-3-Prüfbericht',
    send_ceo:'CEO-Entscheidungsvorlage',
    ceo_decide:'CEO-Entscheidungsvermerk',
    return_t1:'Rückgabe- und Arbeitsauftrag'
  }[last?.action]||'Prüf- und Freigabevermerk';
  const isDraft=!['Freigegeben','Abgelehnt'].includes(workflow.approvalStatus);
  const processFields=Object.entries(c.processFields||{}).filter(([,value])=>String(value||'').trim()).map(([key,value])=>`<tr><td class="k">${esc(key)}</td><td>${nl2br(value)}</td></tr>`).join('');
  const workflowRows=entries.map(item=>`<tr><td>${fmtDateTime(item.ts)}</td><td>${esc(item.actionLabel||item.action)}</td><td>${esc(item.actorName||'—')} · Tier ${esc(item.actorTier||'—')}</td><td>${nl2br(item.reason||'—')}</td></tr>`).join('');
  printDoc(`<div class="doc"><div class="doc-head"><div><div class="t1">ZFC <span>RACING</span></div><div class="t2">Stewards Office · ${esc(reportTitle)}</div></div><div><div class="stw">${esc(c.stw||'—')}</div><div class="stwl">Aktennummer</div></div></div>
    ${isDraft?'<p class="draft-watermark">ENTWURF · NICHT FREIGEGEBEN</p>':''}
    <p style="font-size:12px;color:#666;">${esc(c.processCode)} · ${esc(c.processTitle||'')} · ${esc(c.event||'—')} · Erstellt ${fmtDateTime(c.createdAt)}</p>
    <h3>Zuständigkeit und Freigabe</h3><table><tr><td class="k">Bearbeitungsebene</td><td>${workflow.ownerTier?`Tier ${esc(workflow.ownerTier)}`:'Abgeschlossen'}</td></tr><tr><td class="k">Freigabestatus</td><td>${esc(workflow.approvalStatus||'Noch nicht vorgelegt')}</td></tr><tr><td class="k">Nächster Schritt</td><td>${esc(workflow.nextAction||'—')}</td></tr><tr><td class="k">Ergebnis</td><td>${esc(workflow.decision||'—')}</td></tr></table>
    <h3>Sachverhalt und Vorgangsdaten</h3><p>${nl2br(c.description)||'—'}</p><table>${processFields||'<tr><td>Keine zusätzlichen Angaben</td></tr>'}</table>
    <h3>Übergaben, Prüfungen und Freigaben</h3><table><thead><tr><th>Zeitpunkt</th><th>Aktion</th><th>Verantwortung</th><th>Begründung / Auftrag</th></tr></thead><tbody>${workflowRows}</tbody></table>
    <p style="margin-top:28px;font-size:11px;color:#666;">Dieser Bericht bildet den dokumentierten Aktenstand zum Zeitpunkt des Drucks ab. Änderungen erfolgen als neue Protokolleinträge.</p></div>`);
}

function printLicense(id){
  const d = driverById(id); if(!d) return;
  const t = teamById(d.teamId);
  const html = `
  <div class="doc license-certificate">
    <div class="doc-head">
      <div><div class="t1">ZFC <span>RACING</span></div><div class="t2">Fahrer-Lizenz · Official Racing Certificate</div></div>
      <div><div class="stw">${esc(d.licenseNo||'—')}</div><div class="stwl">Lizenznummer</div></div>
    </div>
    <div style="display:flex;gap:24px;align-items:flex-start;margin-top:6px;">
      <div style="width:110px;height:110px;border:2px solid #c9a227;flex:0 0 auto;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#f2f0eb;">
        ${d.photoUrl? `<img src="${esc(d.photoUrl)}" style="width:100%;height:100%;object-fit:cover;">` : `<span style="font-family:'JetBrains Mono',monospace;font-size:26px;color:#999;">${esc((d.firstName[0]||'')+(d.lastName[0]||''))}</span>`}
      </div>
      <table style="flex:1;">
        <tr><td class="k">Name</td><td><b>${esc(driverName(d))}</b></td></tr>
        <tr><td class="k">Startnummer</td><td>${esc(d.number||'—')}</td></tr>
        <tr><td class="k">Nationalität</td><td>${esc(d.nationality||'—')}</td></tr>
        <tr><td class="k">Geburtsdatum</td><td>${fmtDate(d.dob)}</td></tr>
        <tr><td class="k">Team</td><td>${esc(t?.name||'—')}</td></tr>
        <tr><td class="k">Division</td><td><b>${esc(d.division||'—')}</b></td></tr>
        <tr><td class="k">Lizenzklasse</td><td><b>F1 26</b></td></tr>
      </table>
    </div>

    <h3>Gültigkeit</h3>
    <table>
      <tr><td class="k">Status</td><td><b>${esc(d.licenseStatus||'—')}</b></td></tr>
      <tr><td class="k">Erteilt am</td><td>${fmtDate(d.licenseIssued)}</td></tr>
      <tr><td class="k">Gültig bis</td><td>${fmtDate(d.licenseExpiry)}</td></tr>
      <tr><td class="k">Plattform</td><td>${esc(d.platform||'—')}</td></tr>
      <tr><td class="k">Fahrerklasse</td><td><b>F1 26</b></td></tr>
    </table>

    <h3>Erklärung</h3>
    <p>Der Inhaber dieser Lizenz bestätigt, das Sportliche Reglement der ZFC Racing gelesen, verstanden und vorbehaltlos akzeptiert zu haben, und verpflichtet sich zur Einhaltung sämtlicher sportlichen und disziplinarischen Bestimmungen der Liga.</p>
    <p><span class="stampline">${d.rulesAccepted? '✔ REGLEMENT AKZEPTIERT' : 'REGLEMENT NICHT BESTÄTIGT'}</span></p>

    <div class="sig">
      <div class="sigbox"><div class="sigline">${esc(driverName(d))}<br>Unterschrift Fahrer</div></div>
      <div class="sigbox"><div class="sigline">Race Director<br>ZFC Racing</div></div>
    </div>

    <div class="foot">ZFC RACING STEWARD-SYSTEM // Lizenzdokument automatisch generiert am ${fmtDateTime(Date.now())}</div>
  </div>`;
  printDoc(html);
}

/* ============================= INIT ============================= */
function init(){
  readSupabaseConfigFromUrl();
  loadAll();
  const h = location.hash.replace('#','');
  const [page,id] = h.split('/');
  ROUTE = normalizeRoute(page,id);
  if(location.hash!=='#'+ROUTE.page+(ROUTE.id?'/'+ROUTE.id:'')) location.hash='#'+ROUTE.page+(ROUTE.id?'/'+ROUTE.id:'');
  initSupabase();
}
init();

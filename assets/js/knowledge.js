/* ============================================================================
   Yousecops-IAM-Migration-Planner — Part B Knowledge Base & FR/EN I18N
   ============================================================================ */
(() => {
  const KNOWLEDGE = {
    COMPONENT_TYPES: [
      "source_rh", "annuaire", "idp", "mfa", "iga", "pam", "itsm", "app", "service_account", "database", "other"
    ],

    METHOD_STEPS: [
      { num: "01", title: "Inventorier", desc: "Lister chaque composant : source RH, annuaire, IdP, moteur IGA, PAM, ITSM, applications, comptes de service et bases." },
      { num: "02", title: "Relier", desc: "Pour chaque composant, noter de quoi il dépend en précisant le type de lien (data, auth, provisioning, governance, secrets)." },
      { num: "03", title: "Calculer les vagues", desc: "Règle unique : vague = 1 + la plus haute vague de ses dépendances. Sans dépendance = Vague 0 (socle)." },
      { num: "04", title: "Traiter les blocages", desc: "Repérer les cycles (A ↔ B) via Tarjan SCC et les goulots (fan-out élevé) avant de figer le calendrier." },
      { num: "05", title: "Valider & Retour arrière", desc: "Un Go/No-Go chronométré par vague avec période de coexistence avant décommissionnement." }
    ],

    DEP_TYPES: [
      { id: "data", labelFr: "Données (data)", labelEn: "Data", q: "De quelle donnée d'identité ai-je besoin ?", ex: "IGA dépend de la Source RH", col: "#38bdf8" },
      { id: "auth", labelFr: "Authentification (auth)", labelEn: "Authentication", q: "Qui authentifie mes utilisateurs ?", ex: "Application dépend de l'IdP / SSO", col: "#a78bfa" },
      { id: "provisioning", labelFr: "Provisioning", labelEn: "Provisioning", q: "Qui crée mes comptes et mes droits ?", ex: "Application dépend d'un connecteur IGA", col: "#34d399" },
      { id: "governance", labelFr: "Gouvernance (governance)", labelEn: "Governance", q: "Quels rôles, règles SoD ou certifications ?", ex: "App financière dépend du modèle SoD", col: "#f59e0b" },
      { id: "secrets", labelFr: "Secrets (secrets)", labelEn: "Secrets", q: "Où sont mes mots de passe et clés ?", ex: "Compte de service dépend du PAM", col: "#fb7185" },
      { id: "other", labelFr: "Autre (other)", labelEn: "Other", q: "Tout autre prérequis", ex: "Fenêtre de maintenance, contrat", col: "#94a3b8" }
    ],

    STRATEGIES: [
      { name: "Par vagues (Recommandé)", pros: "Risque réparti, apprentissage progressif entre chaque vague, Go/No-Go explicite.", cons: "Nécessite une coexistence maîtrisée." },
      { name: "Exécution parallèle (Coexistence)", pros: "Ancien et nouveau systèmes fonctionnent ensemble ; limite l'interruption.", cons: "Double gouvernance et synchronisation temporaire." },
      { name: "Strangler Pattern", pros: "Remplacement progressif fonction par fonction derrière une façade (IdP/proxy).", cons: "Architecture de routage transitoire." },
      { name: "Big Bang", pros: "Bascule unique rapide pour très petits périmètres.", cons: "Risque maximal, rollback complexe — déconseillé en entreprise." }
    ],

    PROTOCOLS: {
      OIDC: { complexity: 0.3, usage: "SSO moderne, API", notes: "URI de redirection, scopes, durée des jetons" },
      SAML: { complexity: 0.4, usage: "SSO d'entreprise", notes: "Certificats de signature, attributs, rotation" },
      SCIM: { complexity: 0.4, usage: "Provisioning standard", notes: "Couverture partielle des attributs, pagination" },
      LDAP: { complexity: 0.5, usage: "Annuaire, lecture & auth", notes: "Schéma, filtres, certificats LDAPS" },
      KERBEROS: { complexity: 0.6, usage: "Auth intégrée Windows", notes: "SPN, horloges NTP, domaines de confiance" },
      RADIUS: { complexity: 0.4, usage: "Réseau, VPN, MFA", notes: "Secrets partagés, ports, délais" },
      API: { complexity: 0.7, usage: "Connecteurs spécifiques", notes: "Limites de débit, versions, droits techniques" },
      CUSTOM: { complexity: 0.9, usage: "Applications anciennes", notes: "Maintenance, absence de tests" },
      MANUAL: { complexity: 0.8, usage: "Sans automatisation", notes: "Délais, erreurs humaines" },
      NONE: { complexity: 0.5, usage: "Non renseigné", notes: "À qualifier avant bascule" }
    },

    CYCLE_WORKAROUNDS: [
      { cycle: "IGA ↔ ITSM", why: "L'IGA crée des tickets, l'ITSM approuve via l'IGA", fix: "Migrer l'ITSM d'abord avec l'ancien connecteur, ou stub temporaire" },
      { cycle: "IdP ↔ PAM", why: "Le PAM s'authentifie via l'IdP, les comptes admin IdP sont dans le PAM", fix: "Comptes break-glass locaux hors cycle, puis bascule du PAM" },
      { cycle: "Annuaire ↔ PKI/DNS", why: "Certificats et résolution nécessaires à l'annuaire", fix: "Socle réseau migré en vague 0, certificats provisoires" },
      { cycle: "App ↔ Compte de service ↔ PAM", why: "L'app exige le secret, le PAM exige l'inventaire de l'app", fix: "Mettre le compte en coffre sans rotation, activer la rotation ensuite" }
    ],

    PITFALLS: [
      "Dépendances cachées : comptes de service, scripts, tâches planifiées, flux manuels non documentés.",
      "Applications migrées avant leur connecteur IGA ou leur modèle de rôles.",
      "Attributs mal mappés entre ancien et nouveau système (identifiants, e-mail, manager).",
      "Absence de plan de retour arrière chronométré avant la fenêtre de bascule.",
      "Certificats SAML/TLS ou secrets expirés pendant la période de coexistence.",
      "Comptes privilégiés oubliés hors du coffre PAM.",
      "Inventaire d'applications incomplet (Shadow IT / informatique fantôme).",
      "Dérives de calendrier non répercutées sur les dépendants (d'où la simulation de retard).",
      "Goulot d'étranglement : un composant dont dépendent beaucoup d'autres, à traiter tôt."
    ],

    STANDARDS: [
      { ref: "ISO/IEC 27001:2022", scope: "A.5.15 Contrôle d'accès · A.5.16 Gestion des identités · A.5.17 Authentification · A.5.18 Droits d'accès · A.8.2 Privilèges · A.8.5 MFA" },
      { ref: "NIST SP 800-53 & 800-63", scope: "Familles AC (Access Control) & IA (Identification and Authentication) · Niveaux d'assurance IAL/AAL" },
      { ref: "NIST SP 800-207", scope: "Architecture Zero Trust — Vérification explicite par identité, contexte et moindre privilège" },
      { ref: "CIS Controls v8", scope: "Contrôle 5 (Gestion des comptes & comptes dormants) et Contrôle 6 (Gestion du contrôle d'accès & MFA)" }
    ],

    WAVE_CHECKLISTS: {
      before: [
        "Toutes les dépendances de la vague sont migrées et stables (statut done).",
        "Propriétaires identifiés et disponibles pendant la fenêtre.",
        "Sauvegardes et exports de configuration réalisés.",
        "Environnement de test validé avec jeux de données représentatifs.",
        "Plan de retour arrière écrit, testé et chronométré.",
        "Comptes break-glass testés."
      ],
      gonogo: [
        "Tests de connexion SSO et MFA réussis sur chaque application de la vague.",
        "Provisioning, modification et suppression testés de bout en bout.",
        "Réconciliation sans écart bloquant ; comptes orphelins traités.",
        "Règles SoD vérifiées sur les droits migrés.",
        "Journaux et supervision actifs ; alertes configurées.",
        "Temps de retour arrière inférieur à la fenêtre de maintenance."
      ],
      after: [
        "Surveillance renforcée pendant la période définie.",
        "Comparaison des comptes et droits avant/après.",
        "Décommissionnement planifié seulement après stabilisation."
      ]
    },

    WAVE_NARRATIVES: [
      "Vague 0 (Socle) : Sources RH, DNS/PKI et Annuaires. Aucune dépendance préalable : ils migrent en premier.",
      "Vague 1 (Services IAM) : IdP / SSO, Moteur IGA, MFA et Coffre PAM. Ils s'appuient sur le socle déjà migré.",
      "Vague 2 (Applications Pilotes & Métiers) : Elles se branchent sur des services IAM déjà opérationnels.",
      "Vague 3+ (Applications Critiques & Décommissionnement) : Dépendent d'autres apps, du PAM ou de la gouvernance SoD.",
      "Migration terminée : Chaque composant est passé strictement après l'ensemble de ses dépendances."
    ],

    GLOSSARY: [
      { term: "IAM", def: "Gestion des identités et des accès (qui est qui, qui accède à quoi)." },
      { term: "IGA", def: "Gouvernance des identités et des accès : cycle de vie, demandes, rôles, certifications, SoD." },
      { term: "PAM", def: "Gestion des accès à privilèges : coffre, rotation des secrets, sessions, accès temporaire." },
      { term: "IdP / SP", def: "Fournisseur d'identité (émet les jetons/assertions) / Application qui s'appuie sur l'IdP." },
      { term: "JML", def: "Joiner, Mover, Leaver : arrivée, mutation, départ d'une personne." },
      { term: "Source de vérité", def: "Système qui fait foi pour une donnée d'identité (typiquement la Source RH)." },
      { term: "Birthright access", def: "Accès attribués automatiquement selon le poste ou le service." },
      { term: "Réconciliation", def: "Comparaison entre l'état voulu (IGA) et l'état réel (application cible)." },
      { term: "Compte orphelin / NHI", def: "Compte sans propriétaire identifié / Compte de service ou identité non humaine." },
      { term: "Break-glass", def: "Compte d'urgence très protégé utilisé si les mécanismes normaux sont indisponibles." },
      { term: "Vague", def: "Groupe de composants migrables en parallèle car leurs dépendances sont déjà migrées." },
      { term: "Coexistence", def: "Période où ancien et nouveau systèmes fonctionnent ensemble." }
    ],

    SCENARIOS: {
      b13_jeu1: {
        name: "Jeu B.13 — Architecture 4 Vagues (39j)",
        badge: "Référence",
        summary: "Architecture IAM complète en 4 vagues (Source RH, Annuaire, IdP, IGA, PAM, ERP, CRM, Finance) avec chemin critique de 39 jours.",
        simTargetId: "ann",
        simDelayDays: 5,
        csv: `id,name,type,depends_on,protocol,owner,criticality,complexity,duration_days,notes
hr,Source RH,source_rh,,API,Equipe RH,5,2,5,Point de départ JML
ann,Annuaire,annuaire,,LDAP,Infra,5,3,10,Socle identités et groupes
idp,IdP / SSO,idp,ann:auth,OIDC,IAM,5,3,8,Authentification centrale
iga,Moteur IGA,iga,hr:data;ann:data,SCIM,IAM,4,4,15,Cycle de vie et connecteurs
pam,Coffre PAM,pam,ann:auth,LDAP,Securite,5,4,12,Coffre comptes privilégiés
erp,App ERP,app,idp:auth;iga:provisioning,SAML,Finance,4,3,6,Application critique finance
crm,App CRM,app,idp:auth;iga:provisioning,OIDC,Ventes,3,2,4,Gestion relation client
fin,App Finance,app,erp:governance;pam:secrets,SAML,Finance,5,4,8,Consolidation et trésorerie`
      },
      entra_id: {
        name: "Scénario A — Migration vers Entra ID",
        badge: "IdP / Cloud",
        summary: "Bascule d'un annuaire On-Premise vers Microsoft Entra ID avec MFA FIDO2, application pilote et arrêt AD.",
        simTargetId: "ad",
        simDelayDays: 5,
        csv: `id,name,type,depends_on,protocol,owner,criticality,complexity,duration_days,notes
hr,Workday RH,source_rh,,API,HR Ops,5,2,4,Source JML
dns,PKI & DNS,other,,NONE,NetOps,5,3,5,Socle réseau
ad,AD On-Prem,annuaire,dns:other,LDAP,Infra,5,3,8,Synchronisation AD Connect
entra,Entra ID,idp,ad:data;hr:data,OIDC,Cloud IAM,5,4,10,IdP cible + Conditional Access
mfa,MFA / FIDO2,mfa,entra:auth,OIDC,SecOps,5,2,5,Authentification forte
pilot,App Pilote Wiki,app,entra:auth;mfa:auth,OIDC,IT,2,2,3,Pilote vague 3
sap,SAP ERP,app,entra:auth;mfa:auth,SAML,Finance,5,4,7,Application critique
decom,Décommissionnement AD,other,sap:other;pilot:other,MANUAL,Infra,4,3,5,Arrêt ancien annuaire`
      },
      iga_replace: {
        name: "Scénario B — Remplacement Moteur IGA",
        badge: "IGA",
        summary: "Remplacement d'un IGA legacy (SailPoint/Saviynt) : socle RH/ITSM, modèle de rôles & SoD, connecteurs puis campagnes de certification.",
        simTargetId: "iga_new",
        simDelayDays: 7,
        csv: `id,name,type,depends_on,protocol,owner,criticality,complexity,duration_days,notes
hr,Source RH,source_rh,,API,RH,5,2,5,Données JML autoritaires
ann,Annuaire AD/Entra,annuaire,,LDAP,Infra,5,3,6,Groupes et comptes
itsm,ITSM Workflows,itsm,ann:auth,SAML,Ops,4,3,7,Tickets d'approbation
iga_new,Nouveau Moteur IGA,iga,hr:data;ann:data;itsm:other,SCIM,IAM,5,4,14,Cœur IGA + RBAC/SoD
conn_std,Connecteurs Apps Std,app,iga_new:provisioning,SCIM,IAM,3,2,5,Apps pilotes
conn_erp,Connecteur ERP Critique,app,iga_new:provisioning;iga_new:governance,API,Finance,5,5,10,SoD & entitlements critiques
certif,Campagne Certification,other,conn_std:governance;conn_erp:governance,MANUAL,Audit,4,3,6,Recertification post-bascule
iga_old_off,Arrêt Ancien IGA,other,certif:other,MANUAL,IAM,4,2,3,Décommissionnement`
      },
      pam_deploy: {
        name: "Scénario C — Déploiement Coffre PAM",
        badge: "PAM / Secrets",
        summary: "Déploiement d'un coffre PAM (CyberArk/BeyondTrust) : inventaire comptes privilégiés, break-glass, comptes de service, rotation automatique.",
        simTargetId: "pam_vault",
        simDelayDays: 4,
        csv: `id,name,type,depends_on,protocol,owner,criticality,complexity,duration_days,notes
ann,Annuaire AD,annuaire,,LDAP,Infra,5,3,6,Groupes Admin
mfa,MFA Admin,mfa,ann:auth,RADIUS,SecOps,5,2,4,MFA bastion
pam_vault,Coffre PAM & BreakGlass,pam,ann:auth;mfa:auth,LDAP,SecOps,5,4,12,Vault + comptes urgence
svc_acct,Comptes de Service NHI,service_account,pam_vault:secrets,API,Infra,4,4,8,Onboarding sans rotation
db_prod,Bases de Données Prod,database,pam_vault:secrets;svc_acct:secrets,KERBEROS,DBA,5,4,9,Accès DBA enregistrés
srv_net,Serveurs & Réseau,other,pam_vault:auth;mfa:auth,RADIUS,NetOps,4,3,7,Enregistrement sessions
rot_auto,Rotation Automatique,other,db_prod:secrets;srv_net:secrets,API,SecOps,5,3,5,Rotation généralisée`
      },
      b13_cycle: {
        name: "Scénario D — Démo Cycle IGA ↔ ITSM",
        badge: "Cycle SCC",
        summary: "Cas d'interblocage cyclique : l'IGA crée des tickets dans l'ITSM et l'ITSM approuve via l'IGA. Tarjan SCC propose la rupture optimale.",
        simTargetId: "iga",
        simDelayDays: 5,
        csv: `id,name,type,depends_on,protocol,owner,criticality,complexity,duration_days,notes
hr,Source RH,source_rh,,API,Equipe RH,5,2,5,Source autoritaire
ann,Annuaire AD,annuaire,,LDAP,Infra,5,3,8,Socle AD
iga,Moteur IGA,iga,hr:data;ann:data;itsm:governance,SCIM,IAM,4,4,12,Dépend de ITSM pour approbations
itsm,ServiceNow ITSM,itsm,ann:auth;iga:provisioning,SAML,Ops,4,3,7,Dépend de IGA pour tickets
app1,App Paie,app,iga:provisioning;itsm:auth,SAML,RH,5,4,6,Application paie`
      },
      app_onboarding: {
        name: "Scénario E — Onboarding Multi-Apps Zero Trust",
        badge: "Onboarding",
        summary: "Intégration parallèle de 4 applications (Legacy Kerberos, SaaS OIDC, API Finance, Paie) avec comptes de service.",
        simTargetId: "idp",
        simDelayDays: 6,
        csv: `id,name,type,depends_on,protocol,owner,criticality,complexity,duration_days,notes
hr,Source RH,source_rh,,API,RH,5,2,4,Référentiel identités
ann,Annuaire Central,annuaire,,LDAP,Infra,5,3,6,Groupes RBAC
idp,IdP Zero Trust,idp,ann:auth,OIDC,IAM,5,3,8,SSO & politiques accès
iga,Moteur IGA,iga,hr:data;ann:data,SCIM,IAM,4,4,10,Provisioning SCIM
pam,Coffre PAM,pam,ann:auth,LDAP,SecOps,5,4,8,Coffre secrets NHI
sa_fin,Compte Service Finance,service_account,pam:secrets,API,Finance,4,3,4,Rotation clé API
app_saas,SaaS Collaboratif,app,idp:auth;iga:provisioning,OIDC,IT,2,2,3,Onboarding rapide
app_legacy,App Legacy Intranet,app,ann:auth;iga:provisioning,KERBEROS,IT,3,4,9,SPN Kerberos complexe
app_fin,Plateforme Trésorerie,app,idp:auth;sa_fin:secrets;iga:governance,SAML,Finance,5,4,7,Contrôles SoD + PAM`
      }
    },

    I18N: {
      fr: {
        title: "Yousecops-IAM-Migration-Planner",
        subtitle: "Planification de migration IAM/IGA par dépendances, vagues & chemin critique",
        screens: { graph: "Graphe & Impact", builder: "Assistant Plan & Liens", import: "Import & Validation", plan: "Plan & Gantt", tracking: "Suivi Exécution", cycles: "Cycles & Risques", help: "Guide & Connaissances" },
        nextWave: "Vague suivante",
        prevWave: "Précédente",
        autoPlay: "Lecture auto",
        pause: "Pause",
        reset: "Réinitialiser",
        criticalPath: "Chemin critique",
        totalDuration: "Durée totale",
        wavesCount: "Vagues",
        cyclesCount: "Cycles",
        exportSvg: "Exporter SVG",
        exportCsv: "Plan CSV",
        exportXlsx: "Classeur XLSX",
        exportReport: "Rapport Synthèse",
        exportJson: "Sauvegarde JSON",
        clearAll: "Tout effacer"
      },
      en: {
        title: "Yousecops-IAM-Migration-Planner",
        subtitle: "Dependency-driven IAM/IGA wave planning, impact simulation & critical path",
        screens: { graph: "Graph & Impact", builder: "Plan Builder & Links", import: "Import & Validation", plan: "Plan & Gantt", tracking: "Execution Tracking", cycles: "Cycles & Risks", help: "Guide & Knowledge" },
        nextWave: "Next wave",
        prevWave: "Previous",
        autoPlay: "Auto play",
        pause: "Pause",
        reset: "Reset",
        criticalPath: "Critical path",
        totalDuration: "Total duration",
        wavesCount: "Waves",
        cyclesCount: "Cycles",
        exportSvg: "Export SVG",
        exportCsv: "Plan CSV",
        exportXlsx: "XLSX Workbook",
        exportReport: "Summary Report",
        exportJson: "JSON Backup",
        clearAll: "Clear All"
      }
    }
  };

  if (typeof window !== "undefined") window.IAM_KNOWLEDGE = KNOWLEDGE;
  if (typeof module !== "undefined" && module.exports) module.exports = KNOWLEDGE;
})();

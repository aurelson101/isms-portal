import { formsSlovakMessages } from "./forms-messages";
export const slovakMessages: Readonly<Record<string, string>> = {
  ...formsSlovakMessages,
  "A designated user opens a published sensitive document, expands “Share this sensitive document”, enters the recipient and picks 24 hours, 7, 30 or 90 days, a specific date or Lifetime. The recipient receives an email, reads the document with their own account (read-only, watermarked, no download) and gets a reminder about 48 hours before expiry.":
    "Určený používateľ otvorí zverejnený citlivý dokument, rozbalí „Zdieľať tento citlivý dokument“, zadá príjemcu a vyberie 24 hodín, 7, 30 alebo 90 dní, konkrétny dátum alebo Natrvalo. Príjemca dostane e-mail, číta dokument vo svojom účte (iba na čítanie, s vodoznakom a bez sťahovania) a približne 48 hodín pred uplynutím dostane pripomienku.",
  "A designated user shares a published sensitive document with named people for a chosen period or for life.":
    "Určený používateľ zdieľa zverejnený citlivý dokument s konkrétnymi osobami na zvolené obdobie alebo natrvalo.",
  "A moderator's scope: the account carries three global permissions (manage, publish, delete). In Access rules, edit, publish and archive permissions are then set per space, per category and per subcategory; a subcategory inherits from its category unless a rule says otherwise. There is no per-menu setting: displayed menus follow these effective rights, and the API refuses any action outside the scope.":
    "Rozsah moderátora: účet má tri globálne oprávnenia (spravovať, publikovať, odstrániť). V Pravidlách prístupu sa upravovanie, publikovanie a archivácia nastavujú podľa priestoru, kategórie a podkategórie; podkategória dedí oprávnenia kategórie, ak pravidlo neurčuje inak. Nastavenie podľa ponuky neexistuje: zobrazené ponuky vychádzajú z účinných práv a API odmietne každú akciu mimo rozsahu.",
  "AD search unavailable. Please retry.":
    "Vyhľadávanie v AD nie je dostupné. Skúste to znova.",
  "Add a document": "Pridať dokument",
  "Add the users allowed to create sensitive documents; each receives an email.":
    "Pridajte používateľov oprávnených vytvárať citlivé dokumenty; každý dostane e-mail.",
  "Choose a document to view it and manage named recipients. Space read permissions alone do not grant access.":
    "Vyberte dokument na zobrazenie a správu konkrétnych príjemcov. Samotné právo čítania priestoru neudeľuje prístup.",
  "Confirm sharing": "Potvrdiť zdieľanie",
  "Content and access > Sensitive documents. Add, by sign-in name or email, the users allowed to create sensitive documents: they and administrators can tick “Sensitive document” at import, or change it on an existing document via Edit (including published ones; the watermarked copy is then generated). Each added user receives a “Sensitive document” template email; Remove withdraws the right without deleting documents.":
    "Obsah a prístup > Citlivé dokumenty. Podľa prihlasovacieho mena alebo e-mailu pridajte používateľov oprávnených vytvárať citlivé dokumenty: oni a správcovia môžu pri importe označiť „Citlivý dokument“ alebo túto voľbu zmeniť cez Upraviť pri existujúcom dokumente (aj zverejnenom; vytvorí sa kópia s vodoznakom). Každý pridaný používateľ dostane e-mail podľa šablóny „Citlivý dokument“; Odobrať zruší právo bez odstránenia dokumentov.",
  "Create linked document": "Vytvoriť dokument s odkazom",
  "Document created as a draft. Publish it from managed documents.":
    "Dokument bol vytvorený ako koncept. Zverejnite ho zo spravovaných dokumentov.",
  "Enter a name or email to search AD, or enter the ISMS account email directly.":
    "Zadajte meno alebo e-mail na vyhľadanie v AD alebo priamo e-mail účtu ISMS.",
  "In Moderators, select the AD user or group from search results and enter a justification. Check membership before granting the MODERATOR role. Adding a moderator does not require a second administrator's approval (reserved for administrator accounts and groups).":
    "V časti Moderátori vyberte používateľa alebo skupinu AD z výsledkov a zadajte odôvodnenie. Pred udelením roly MODERATOR overte členstvo. Pridanie moderátora nevyžaduje schválenie druhým správcom (to je vyhradené pre účty a skupiny správcov).",
  "In Sensitive documents, enter the user's sign-in name or email, then Add and notify. This user (and administrators) can then tick or change “Sensitive document”.":
    "V časti Citlivé dokumenty zadajte prihlasovacie meno alebo e-mail používateľa a vyberte Pridať a upozorniť. Tento používateľ a správcovia potom môžu označiť alebo zmeniť „Citlivý dokument“.",
  "Link preview": "Ukážka odkazu",
  "Manage a sensitive document": "Spravovať citlivý dokument",
  "Managed at source": "Spravované pri zdroji",
  "No sensitive document in this view. Upload a file or create a link with Sensitive document selected.":
    "V tomto zobrazení nie je žiadny citlivý dokument. Nahrajte súbor alebo vytvorte odkaz s označenou voľbou Citlivý dokument.",
  "No share or email has been created yet. Access remains tied to group membership; the list may change. Preview limited to 10 addresses.":
    "Zatiaľ nebol vytvorený žiadny prístup ani odoslaný e-mail. Prístup zostáva viazaný na členstvo v skupine; zoznam sa môže zmeniť. Ukážka je obmedzená na 10 adries.",
  "Only authenticated members of the selected group can read the document during the chosen period.":
    "Dokument môžu počas zvoleného obdobia čítať iba overení členovia vybranej skupiny.",
  "Preview recipients": "Zobraziť ukážku príjemcov",
  "Publish the document from Documents before creating a named share.":
    "Pred vytvorením menovitého prístupu zverejnite dokument v časti Dokumenty.",
  "Recipient type": "Typ príjemcu",
  "Sensitive documents: a moderator can create or share them only if designated in Sensitive documents (administration). Otherwise the “sensitive” option is refused at import.":
    "Citlivé dokumenty: moderátor ich môže vytvárať alebo zdieľať iba vtedy, ak je určený v časti Citlivé dokumenty (správa). Inak sa voľba „citlivý“ pri importe odmietne.",
  "Sensitive link (named sharing in ISMS)":
    "Citlivý odkaz (menovité zdieľanie v ISMS)",
  "Sharing is limited to users designated by an administrator in Sensitive documents.":
    "Zdieľanie je obmedzené na používateľov určených správcom v časti Citlivé dokumenty.",
  "The Active shares list lets you revoke an access at any time. Sharing again with the same person replaces their previous share. Creations, shares and revocations are written to the audit log. No anonymous link exists for sensitive documents.":
    "Zoznam Aktívne prístupy umožňuje kedykoľvek zrušiť prístup. Opätovné zdieľanie s rovnakou osobou nahradí jej predchádzajúci prístup. Vytvorenie, zdieľanie a zrušenie sa zapisujú do auditu. Pre citlivé dokumenty neexistuje anonymný odkaz.",
  "To share: open the published document, expand Share, choose the recipient and duration (24 h, 7, 30, 90 days, specific date or Lifetime).":
    "Zdieľanie: otvorte zverejnený dokument, rozbaľte Zdieľať a vyberte príjemcu a trvanie (24 h, 7, 30, 90 dní, konkrétny dátum alebo Natrvalo).",
  "User / email": "Používateľ / e-mail",
  "email recipients": "e-mailoví príjemcovia",

  "Review settings": "Nastavenia revízií",
  "Automatic review interval": "Interval automatických revízií",
  days: "dní",
  "Schedule the next review": "Naplánovať ďalšiu revíziu",
  "Automatic periodic review: one moderator or administrator decision is required.":
    "Automatická pravidelná revízia: vyžaduje sa jedno rozhodnutie moderátora alebo správcu.",
  "Automatic publication review: a decision is required by the displayed deadline. Rejection archives the document.":
    "Automatická revízia po zverejnení: rozhodnutie sa vyžaduje do uvedeného termínu. Zamietnutím sa dokument archivuje.",
  "Default: 30 days. Applies to new automatic reviews and after approval. Already scheduled deadlines remain unchanged. Alerts are sent in English to authorized administrators and moderators.":
    "Predvolená hodnota: 30 dní. Platí pre nové automatické revízie a po schválení. Už naplánované termíny zostávajú nezmenené. Upozornenia sa posielajú v angličtine oprávneným správcom a moderátorom.",
  "GED metadata": "Metadáta GED",
  "The list uses twenty documents per page. Search covers titles, descriptions and metadata across all authorized pages. Sorting lets you compare latest updates, publication dates or states. The timeline shows key dates and versions.":
    "Zoznam zobrazuje dvadsať dokumentov na stránku. Vyhľadávanie zahŕňa názvy, opisy a metadáta na všetkých povolených stránkach. Zoradiť možno podľa zmeny, zverejnenia alebo stavu. Časová os zobrazuje hlavné dátumy a verzie.",
  "Administrator: Documents > Edit metadata. Moderator: Managed documents > Edit. The portal also offers Edit when you have edit permission. No new file or version number is created.":
    "Správca: Dokumenty > Upraviť metadáta. Moderátor: Spravované dokumenty > Upraviť. Portál umožňuje úpravu aj používateľom s príslušným oprávnením. Nevytvára sa nový súbor ani číslo verzie.",
  "Choose a template: policy, procedure, guide, evidence or record. It applies immediately and only adds missing fields, preserving existing values. Example: reference POL-001, owner Quality, keywords security, SSO and a review date.":
    "Vyberte šablónu: politika, postup, príručka, dôkaz alebo záznam. Použije sa okamžite a pridá len chýbajúce polia bez prepísania existujúcich hodnôt. Príklad: referencia POL-001, vlastník Kvalita, kľúčové slová bezpečnosť, SSO a dátum revízie.",
  "For a custom field, enter its name and value, then click Add. The limit is 20 fields in total, 64 characters per name and 1,000 per value. A pending field blocks saving: add it or clear both inputs.":
    "Pri vlastnom poli zadajte názov a hodnotu a kliknite na Pridať. Limit je 20 polí, 64 znakov pre názov a 1 000 pre hodnotu. Nepotvrdené pole bráni uloženiu: pridajte ho alebo vymažte oba vstupy.",
  "Then click Save. Reopen Edit to check the stored values. Empty fields are hidden in Document information; expand that panel to read completed fields. If a conflict occurs, keep your entered values and reopen the document to compare.":
    "Kliknite na Uložiť a znova otvorte Upraviť na kontrolu uložených hodnôt. Prázdne polia sa v informáciách o dokumente nezobrazujú; rozbaľte panel na zobrazenie vyplnených polí. Pri konflikte zachovajte zadané hodnoty a znova otvorte dokument na porovnanie.",
  "Search includes metadata names and values, including in favorites, subject to your ACLs. In the reading view, click a keyword to find related documents. Separate keywords with a comma, semicolon or line break.":
    "Vyhľadávanie zahŕňa názvy a hodnoty metadát aj v obľúbených podľa vašich ACL. V zobrazení na čítanie kliknite na kľúčové slovo a vyhľadajte súvisiace dokumenty. Kľúčové slová oddeľujte čiarkou, bodkočiarkou alebo novým riadkom.",
  "The review date must be valid; it does not schedule a reminder. Configure reviews in Governance. Owner and document type do not change ACLs. The audit identifies added, modified and removed fields without copying their values.":
    "Dátum revízie musí byť platný; nenaplánuje pripomienku. Revízie nastavte v správe riadenia. Vlastník a typ dokumentu nemenia ACL. Audit identifikuje pridané, upravené a odstránené polia bez kopírovania ich hodnôt.",
  "Field value": "Hodnota poľa",
  "Click Add to confirm the field, or clear the inputs before saving.":
    "Kliknite na Pridať na potvrdenie poľa alebo pred uložením vymažte zadané údaje.",
  "The template is applied when selected. Click Save to keep your changes. Empty fields are hidden in the reading view.":
    "Šablóna sa použije pri výbere. Zmeny zachováte kliknutím na Uložiť. Prázdne polia sa v zobrazení na čítanie nezobrazujú.",
  Policy: "Politika",
  Procedure: "Postup",
  Guide: "Príručka",
  Evidence: "Dôkaz",
  Record: "Záznam",
  "Document type": "Typ dokumentu",
  "Review date": "Dátum revízie",
  "Metadata template": "Šablóna metadát",
  "Complete metadata": "Doplniť metadáta",
  "fields completed": "vyplnených polí",
  "The template only adds missing fields. The review date is descriptive; schedule reminders in Governance.":
    "Šablóna pridá iba chýbajúce polia. Dátum revízie je opisný; pripomienky naplánujte v správe riadenia.",
  "Add a reference, owner or keywords. These fields are searchable, including in your favorites, without changing the file version.":
    "Pridajte referenciu, vlastníka alebo kľúčové slová. Tieto polia možno vyhľadávať aj medzi obľúbenými bez zmeny verzie súboru.",
  Keywords: "Kľúčové slová",
  "Custom fields": "Vlastné polia",
  "Field name": "Názov poľa",
  "Entire space (inheritance)": "Celý priestor (dedenie)",
  "Parent permissions are inherited unless this category has its own rules.":
    "Dedia sa oprávnenia nadradenej úrovne, pokiaľ táto kategória nemá vlastné pravidlá.",
  "Languages and personal preferences": "Jazyky a osobné predvoľby",
  "From your profile, open Display preferences, choose your default interface language and wait for confirmation. The choice is saved in your account and applies to the user, moderator and administrator workspaces, including on another device.":
    "Vo svojom profile otvorte Predvoľby zobrazenia, vyberte predvolený jazyk rozhrania a počkajte na potvrdenie. Voľba sa uloží do účtu a platí pre priestory používateľa, moderátora a správcu aj na inom zariadení.",
  "In Administration > Languages, enable the available languages among FR, EN, ES and SK, select the portal default language and save. At least one language must remain enabled; the default language must be enabled. Reload other tabs after a change.":
    "V Správa > Jazyky zapnite dostupné jazyky FR, EN, ES a SK, vyberte predvolený jazyk portálu a uložte nastavenia. Aspoň jeden jazyk musí zostať zapnutý; predvolený jazyk musí byť zapnutý. Po zmene obnovte ostatné karty.",
  "For an upload, batch import or new version, choose the actual file language from the enabled languages. File language is independent of interface language; this choice does not translate content. Existing documents remain readable if their language is disabled.":
    "Pri nahrávaní, hromadnom importe alebo novej verzii vyberte skutočný jazyk súboru zo zapnutých jazykov. Jazyk súboru je nezávislý od jazyka rozhrania; táto voľba neprekladá obsah. Existujúce dokumenty zostanú čitateľné aj po vypnutí ich jazyka.",
  "An enabled personal preference takes priority. If it is disabled, the portal uses an enabled browser language, then the portal default language. Disabling a language hides the corresponding interface and new-upload choices; it does not delete any document.":
    "Zapnutá osobná predvoľba má prednosť. Ak je vypnutá, portál použije zapnutý jazyk prehliadača a potom predvolený jazyk portálu. Vypnutie jazyka skryje príslušné voľby rozhrania a nového nahrávania; neodstráni žiadny dokument.",
  "Check the language after signing in again, the upload choices and access to existing documents. If saving fails, retry and wait for confirmation before leaving preferences.":
    "Po opätovnom prihlásení overte jazyk, možnosti nahrávania a prístup k existujúcim dokumentom. Ak uloženie zlyhá, skúste to znova a pred opustením predvolieb počkajte na potvrdenie.",
  "PDF, Excel and protected files": "PDF, Excel a chránené súbory",
  "PDF: use page navigation and zoom. Reading progress is saved per version in this browser when local storage is available; it is not synchronized between devices.":
    "PDF: použite navigáciu po stranách a priblíženie. Priebeh čítania sa ukladá pre každú verziu v tomto prehliadači, ak je dostupné miestne úložisko; medzi zariadeniami sa nesynchronizuje.",
  "Excel: select a worksheet, search it and adjust column filters. Restore file filters returns to saved criteria; Clear filters removes them. Include following rows with blank values is optional. Filtering is read-only and never changes the uploaded file.":
    "Excel: vyberte hárok, vyhľadávajte v ňom a upravte filtre stĺpcov. Obnoviť filtre súboru obnoví uložené kritériá; Vymazať filtre ich odstráni. Zahrnutie nasledujúcich riadkov bez hodnoty je voliteľné. Filtrovanie je iba na čítanie a nikdy nemení nahraný súbor.",
  "Excel preview shows 100 rows per page, with a limit of 5,000 rows and 128 columns per worksheet. A truncation warning means the preview is incomplete. Hidden rows and sheets are not an access-control mechanism; download remains subject to ISMS permissions.":
    "Ukážka Excelu zobrazuje 100 riadkov na stránku, najviac 5 000 riadkov a 128 stĺpcov na hárok. Upozornenie na skrátenie znamená neúplnú ukážku. Skryté riadky a hárky nie sú riadením prístupu; sťahovanie naďalej podlieha oprávneniam ISMS.",
  "Purview is optional and disabled by default. The MIP reader requires Microsoft SSO, certificate configuration and Azure Rights Management Service application permission Content.DelegatedReader with administrator consent, not a Microsoft Graph permission. ISMS permissions and the user's VIEW and EXTRACT rights are required; SSO alone is insufficient. Do not add Content.SuperUser.":
    "Purview je voliteľný a predvolene vypnutý. Čítačka MIP vyžaduje Microsoft SSO, konfiguráciu certifikátu a aplikačné oprávnenie Content.DelegatedReader služby Azure Rights Management Service so súhlasom správcu, nie oprávnenie Microsoft Graph. Vyžadujú sa oprávnenia ISMS a práva používateľa VIEW a EXTRACT; samotné SSO nestačí. Nepridávajte Content.SuperUser.",
  "At /moderator, Managed documents, Document import and My document permissions are separate views. Space submenus show only areas you can manage; choosing a space filters documents on the server.":
    "V /moderator sú Spravované dokumenty, Import dokumentov a Moje práva pre dokumenty samostatné zobrazenia. Podponuky zobrazujú iba priestory, ktoré môžete spravovať; výber priestoru filtruje dokumenty na serveri.",
  "The portal and moderator workspace show at most twenty documents per page. Previous and Next retain the space and search. Changing space or returning to Managed documents starts at page 1.":
    "Portál a priestor moderátora zobrazujú najviac dvadsať dokumentov na stránku. Predchádzajúce a Ďalšie zachovajú priestor a vyhľadávanie. Zmena priestoru alebo návrat na Spravované dokumenty vráti stránku 1.",
  "Use Edit for metadata without creating a version, and New version to replace the file. Switching views preserves open forms and selected files; changing space may ask you to discard unsaved edits. Cards adapt to mobile, QHD and 4K screens.":
    "Na metadáta bez vytvorenia verzie použite Upraviť a na nahradenie súboru Nová verzia. Zmena zobrazenia zachová otvorené formuláre a vybraté súbory; zmena priestoru môže vyžadovať zahodenie neuložených zmien. Karty sa prispôsobujú mobilným obrazovkám, QHD a 4K.",
  " (new tab)": " (nová karta)",
  " · Until ": " · Do ",
  "A Graph HTTP 202 means accepted, not received. Do not repeatedly retry an already accepted message. Webhook URLs, passwords and private keys are secrets: never include them in screenshots or examples. A successful SMTP test does not validate Graph, and vice versa.":
    "HTTP 202 z Graph znamená prijatie, nie doručenie. Už prijatú správu opakovane neposielajte. URL webhookov, heslá a súkromné kľúče sú tajomstvá: nedávajte ich do snímok ani príkladov. Úspešný test SMTP neoveruje Graph a naopak.",
  "A PostgreSQL, Redis, storage or antivirus failure may prevent some operations even when the portal loads.":
    "Výpadok PostgreSQL, Redis, úložiska alebo antivírusu môže blokovať operácie, aj keď sa portál načíta.",
  "A connectivity test does not prove ingestion: check Zabbix, Wazuh or the receiving service.":
    "Test spojenia nepotvrdzuje príjem: overte Zabbix, Wazuh alebo prijímajúcu službu.",
  "A directory CA certificate is not an SSO client certificate. Manage each certificate renewal in its own configuration and keep private keys outside the source repository.":
    "Certifikát CA adresára nie je klientsky certifikát SSO. Obnovujte ich oddelene a súkromné kľúče uchovávajte mimo zdrojového kódu.",
  "A field exceeds the allowed length.": "Pole prekračuje povolenú dĺžku.",
  "A group present in ISMS grants no rights without an associated rule. Deleting its local entry does not delete the AD group; it may return at the next synchronization.":
    "Skupina v ISMS nemá práva bez pravidla prístupu. Odstránenie miestnej položky neodstráni skupinu AD; synchronizácia ju môže obnoviť.",
  "A maximum of one or two public certificates, stored in PostgreSQL and kept separate from documents.":
    "Najviac jeden alebo dva verejné certifikáty uložené v PostgreSQL oddelene od dokumentov.",
  "A rule associates a group with a space and distinct capabilities: reading, previewing, downloading or management operations. Filter by group and space to inspect the matrix, then use the group button to open the editor.":
    "Pravidlo spája skupinu s priestorom a samostatnými právami: čítanie, náhľad, sťahovanie či správa. Filtrujte podľa skupiny a priestoru a tlačidlom skupiny otvorte editor.",
  "A rule in this editor applies to the space, not to an isolated subcategory. Do not treat document organization as a security restriction: create a separate space if its audience must differ.":
    "Pravidlo v tomto editore platí pre celý priestor, nie jednu podkategóriu. Organizácia dokumentov nie je bezpečnostné obmedzenie: pri odlišnom publiku vytvorte samostatný priestor.",
  "A send test may transmit a real message. Use an authorized test destination and review delivery history. Provider acceptance does not prove receipt: also check the recipient mailbox and mail filtering.":
    "Test odoslania môže poslať skutočnú správu. Použite oprávnený skúšobný cieľ a overte históriu doručovania. Prijatie poskytovateľom nedokazuje doručenie: overte aj schránku a filtrovanie pošty.",
  "A technical log or email does not replace a business audit record. Do not directly change audit rows to fix an incident; perform a new authorized operation and retain records.":
    "Technický záznam ani e-mail nenahrádzajú audit. Neupravujte riadky auditu: vykonajte novú oprávnenú operáciu a zachovajte záznamy.",
  "A tracking reference will be provided after submission.":
    "Po odoslaní dostanete sledovacie číslo.",
  "AD administrator groups": "Skupiny správcov AD",
  "AD group": "Skupina AD",
  "AD group DN": "DN skupiny AD",
  "AD group description": "Popis skupiny AD",
  "AD group name": "Názov skupiny AD",
  "AD group reference added.": "Odkaz na skupinu AD bol pridaný.",
  "AD selection": "Výber AD",
  "AD synchronized": "Synchronizované z AD",
  "AD user": "Používateľ AD",
  "AD users": "Používatelia AD",
  Accepted: "Prijaté",
  "Accepted by mail provider": "Prijaté poskytovateľom pošty",
  "Accepted formats: ADCS certificate or chain in X.509 PEM, DER or PKCS#7 format (.pem, .crt, .cer, .p7b, .p7c), without a private key.":
    "Podporované formáty: certifikát ADCS alebo reťazec X.509 PEM, DER či PKCS#7 (.pem, .crt, .cer, .p7b, .p7c), bez súkromného kľúča.",
  "Accepted formats: PDF, Word (.docx), and Excel (.xlsx), up to 50 MB.":
    "Podporované formáty: PDF, Word (.docx) a Excel (.xlsx), najviac 50 MB.",
  "Accepted formats: PDF, Word DOCX and Excel XLSX. Users view them in read-only mode.":
    "Podporované formáty: PDF, Word DOCX a Excel XLSX. Používatelia majú zobrazenie iba na čítanie.",
  "Access changed.": "Prístup bol zmenený.",
  "Access denied": "Prístup zamietnutý",
  "Access duration": "Trvanie prístupu",
  "Access governance": "Riadenie prístupov",
  "Access key ID": "ID prístupového kľúča",
  "Access must be checked after the decision with the relevant account. Do not add an overly broad group to handle an individual request, and do not copy confidential comments into requester email.":
    "Po rozhodnutí overte prístup príslušným účtom. Nepridávajte príliš širokú skupinu kvôli individuálnej žiadosti a nekopírujte dôverné komentáre do e-mailu žiadateľovi.",
  "Access request": "Žiadosť o prístup",
  "Access request justification": "Odôvodnenie žiadosti o prístup",
  "Access requests": "Žiadosti o prístup",
  "Access rights management": "Správa prístupových práv",
  "Access rules": "Pravidlá prístupu",
  "Access source": "Zdroj prístupu",
  "Account preferences": "Predvoľby účtu",
  Acknowledge: "Potvrdiť prijatie",
  Action: "Akcia",
  "Action required": "Vyžaduje sa akcia",
  Actions: "Akcie",
  "Activation requires a pilot assignment, a client secret installed on the server, and a controlled deployment. Secrets are never entered or displayed here.":
    "Aktivácia vyžaduje priradenie pilotného účtu, tajomstvo klienta na serveri a kontrolované nasadenie. Tajomstvá sa tu nezadávajú ani nezobrazujú.",
  Active: "Aktívne",
  "Active Directory": "Active Directory",
  "Active Directory group": "Skupina Active Directory",
  "Active Directory groups": "Skupiny Active Directory",
  "Active Directory session": "Relácia Active Directory",
  "Active Directory sign-in is unavailable.":
    "Prihlásenie cez Active Directory nie je dostupné.",
  "Active administrator sessions": "Aktívne relácie správcov",
  "Active filters": "Aktívne filtre",
  "Active rules": "Aktívne pravidlá",
  "Active sessions": "Aktívne relácie",
  Activity: "Aktivita",
  Add: "Pridať",
  "Add 30-day CAPA": "Pridať 30-dňovú CAPA",
  "Add a comment explaining the decision.":
    "Pridajte komentár vysvetľujúci rozhodnutie.",
  "Add a control": "Pridať kontrolné opatrenie",
  "Add a local administrator": "Pridať miestneho správcu",
  "Add a local moderator": "Pridať miestneho moderátora",
  "Add a rule": "Pridať pravidlo",
  "Add an AD group": "Pridať skupinu AD",
  "Add an Active Directory group": "Pridať skupinu Active Directory",
  "Add an Active Directory user": "Pridať používateľa Active Directory",
  "Add categories and their hierarchy.": "Pridajte kategórie a ich hierarchiu.",
  "Add category": "Pridať kategóriu",
  "Add moderator": "Pridať moderátora",
  "Add moderator group": "Pridať skupinu moderátorov",
  "Add selected group": "Pridať vybranú skupinu",
  "Add selected user": "Pridať vybraného používateľa",
  "Add storage": "Pridať úložisko",
  "Add subcategory": "Pridať podkategóriu",
  "Add this key to Microsoft Authenticator, Google Authenticator, or another TOTP app:":
    "Pridajte tento kľúč do Microsoft Authenticator, Google Authenticator alebo inej aplikácie TOTP:",
  "Add to favorites": "Pridať medzi obľúbené",
  "Adding…": "Pridáva sa…",
  "Adjust thresholds to real activity to avoid overwhelming recipients.":
    "Prispôsobte prahy skutočnej aktivite, aby príjemcovia neboli zahltení.",
  Administration: "Administrácia",
  Administrator: "Správca",
  "Administrator accounts": "Účty správcov",
  "Administrator added.": "Správca bol pridaný.",
  "Administrator group added.": "Skupina správcov bola pridaná.",
  "Administrator profile": "Profil správcu",
  "Administrator profile manages personal settings and available security features. Administrator accounts manages accounts, group associations and active sessions. Verify fallback access before removing the last administrator.":
    "Profil správcu obsahuje osobné nastavenia a dostupné bezpečnostné funkcie. Účty správcov spravujú účty, skupiny a aktívne relácie. Pred odobratím posledného správcu overte záložný prístup.",
  "Administrator sign in": "Prihlásenie správcu",
  "Administrator summary": "Súhrn správcov",
  "Administrator username": "Používateľské meno správcu",
  "Administrators retain all rights; this matrix applies to standard users.":
    "Správcovia si zachovávajú všetky práva; táto matica platí pre bežných používateľov.",
  "Advanced settings": "Rozšírené nastavenia",
  "Advanced settings concerns technical configuration offered by the application. Do not change a key or value without understanding its purpose; prefer a dedicated menu when available and keep secrets out of screenshots, exports and public repositories.":
    "Rozšírené nastavenia obsahujú technickú konfiguráciu aplikácie. Nemeňte kľúč či hodnotu bez pochopenia účelu; uprednostnite samostatnú ponuku. Tajomstvá nepatria do snímok, exportov ani verejných repozitárov.",
  "After publishing, check the document from the portal as a standard reader, then check the review queue in ISMS governance. Publication notifications and review alerts are two distinct events.":
    "Po publikovaní overte dokument na portáli bežným čitateľom a potom front revízií v riadení ISMS. Upozornenie na publikáciu a upozornenie na revíziu sú rozdielne udalosti.",
  "Alert channel configuration": "Konfigurácia kanálov upozornení",
  "Alert channels": "Kanály upozornení",
  "Alert channels saved and secrets encrypted.":
    "Kanály upozornení boli uložené a tajomstvá zašifrované.",
  "Alert policy saved.": "Politika upozornení bola uložená.",
  "Alert thresholds": "Prahy upozornení",
  "Alert thresholds and channel": "Prahy a kanál upozornení",
  "Alert thresholds configures external alert activation, thresholds and channel. Integrations groups monitoring connections, including Zabbix and Wazuh according to available options. Check destination, credentials and connectivity before activation.":
    "Prahy upozornení nastavujú aktiváciu externých upozornení, prahy a kanál. Integrácie združujú dostupné prepojenia vrátane Zabbix a Wazuh. Pred aktiváciou overte cieľ, prihlasovacie údaje a spojenie.",
  All: "Všetky",
  "All administrators can grant or revoke these rights. The primary account remains protected against deletion.":
    "Všetci správcovia môžu udeliť alebo odobrať tieto práva. Hlavný účet je chránený pred odstránením.",
  "All authenticated users": "Všetci prihlásení používatelia",
  "All documents": "Všetky dokumenty",
  "All documents in this section": "Všetky dokumenty v tejto sekcii",
  "All formats": "Všetky formáty",
  "All groups": "Všetky skupiny",
  "All groups are current.": "Všetky skupiny sú aktuálne.",
  "All languages": "Všetky jazyky",
  "All spaces": "Všetky priestory",
  "All statuses": "Všetky stavy",
  "All types": "Všetky typy",
  "All user requests have been deleted.":
    "Všetky žiadosti používateľov boli odstránené.",
  "An SSO account is not necessarily managed like a local account. Only use actions offered for your sign-in method.":
    "Účet SSO sa nemusí spravovať ako miestny účet. Používajte iba akcie dostupné pre váš spôsob prihlásenia.",
  "An authorized Docker collector can join the observability network identified in the interface. Check the ISMS test, then a timestamped metric in Zabbix/Prometheus or an identified event in Wazuh. Finally test a detection rule and notification in staging.":
    "Oprávnený zberač Docker sa môže pripojiť k sieti sledovania uvedenej v rozhraní. Overte test ISMS a metriku s časom v Zabbix/Prometheus alebo identifikovanú udalosť vo Wazuh. Pravidlo detekcie a upozornenie testujte v skúšobnom prostredí.",
  "An email accepted by the provider is not proof of receipt.":
    "Prijatie e-mailu poskytovateľom nepotvrdzuje doručenie.",
  "An operator applies the file to the target collector, adapts hostnames, certificates and paths, then reloads that service using its procedure. API /metrics stays on the private network; do not expose it to the Internet to simplify testing.":
    "Operátor použije súbor na cieľovom zberači, upraví názvy hostiteľov, certifikáty a cesty a obnoví službu jej postupom. API /metrics musí zostať v súkromnej sieti; nezverejňujte ho na internete kvôli testovaniu.",
  "An operator runs the read-only commands below from the server using the actual deployment Compose files. Check container states, recent errors, free space and inodes. Do not publish logs without masking sensitive data.":
    "Operátor spustí nižšie uvedené príkazy iba na čítanie na serveri so skutočnými súbormi Compose. Overí kontajnery, nedávne chyby, voľné miesto a inody. Záznamy nezverejňujte bez skrytia citlivých údajov.",
  "Analyze and correct root cause": "Analyzujte a odstráňte hlavnú príčinu",
  "Annual acknowledgements": "Ročné potvrdenia",
  "Annual incident reports": "Ročné správy o incidentoch",
  "Annual recertification": "Ročné opätovné overenie",
  "Annual register summary": "Ročný súhrn registra",
  "Annual report": "Ročná správa",
  "Annual report created.": "Ročná správa bola vytvorená.",
  "Annual report deleted.": "Ročná správa bola odstránená.",
  "Annual report updated.": "Ročná správa bola aktualizovaná.",
  "Annual summary": "Ročný súhrn",
  Applicability: "Uplatniteľnosť",
  Applicable: "Uplatniteľné",
  "Apply available filters and check action, result and date.":
    "Použite dostupné filtre a overte akciu, výsledok a dátum.",
  "Approval request": "Žiadosť o schválenie",
  "Approval requires management permissions; check the decision author and date in the record.":
    "Schválenie vyžaduje správcovské oprávnenia; overte autora a dátum rozhodnutia v zázname.",
  "Approvals and Reviews": "Schválenia a revízie",
  Approve: "Schváliť",
  "Approve this request?": "Schváliť túto žiadosť?",
  Approved: "Schválené",
  "Approved review": "Schválená revízia",
  Approver: "Schvaľovateľ",
  Archive: "Archivovať",
  "Archive / delete": "Archivovať / odstrániť",
  "Archive content that should no longer be distributed. Deletion is a different operation: read the confirmation and verify the selected document. Use the trash for recoverable items and check their permissions after restoration.":
    "Archivujte obsah, ktorý už nemá byť distribuovaný. Odstránenie je iná operácia: prečítajte potvrdenie a overte dokument. Obnoviteľné položky nájdete v koši; po obnove overte práva.",
  "Archive {0}?": "Archivovať {0}?",
  Archived: "Archivované",
  "Archiving, deletion and restoration": "Archivácia, odstránenie a obnovenie",
  "Area pages": "Stránky oblastí",
  "Assign permissions to groups and verify the result with a representative user account. After moving a document to another category, check it in the portal and in access rules.":
    "Priraďte práva skupinám a overte ich bežným účtom. Po presune dokumentu skontrolujte portál a pravidlá prístupu.",
  "Assign the intended role and check active sessions.":
    "Priraďte požadovanú rolu a overte aktívne relácie.",
  "Assign the required spaces and document capabilities.":
    "Priraďte požadované priestory a oprávnenia pre dokumenty.",
  Assignments: "Priradenia",
  "Associate groups and permissions in Access rules.":
    "Prepojte skupiny a oprávnenia v pravidlách prístupu.",
  "Associated active connectors will be disabled. Continue?":
    "Priradené aktívne konektory budú vypnuté. Pokračovať?",
  Attempts: "Pokusy",
  "Audit exports may contain sensitive information. Restrict distribution and apply your organization's retention policy.":
    "Export auditu môže obsahovať citlivé údaje. Obmedzte distribúciu a uplatnite politiku uchovávania organizácie.",
  "Audit log": "Denník auditu",
  "Authorization matrix": "Matica oprávnení",
  "Authorized sections": "Povolené sekcie",
  Automatic: "Automaticky",
  "Automatic annual review: one moderator or administrator decision is required.":
    "Automatická ročná revízia: vyžaduje sa jedno rozhodnutie moderátora alebo správcu.",
  "Automatic publication review: a decision is due within 30 days. Rejection archives the document.":
    "Automatická revízia publikácie: rozhodnutie do 30 dní. Zamietnutie archivuje dokument.",
  "Automatic retention of the 50 most recent events.":
    "Automatické uchovávanie 50 najnovších udalostí.",
  "Automatic sign-in": "Automatické prihlásenie",
  "Automatic sign-in could not be started. Use your credentials.":
    "Automatické prihlásenie sa nepodarilo spustiť. Použite prihlasovacie údaje.",
  "Available for uploads": "Dostupné na nahrávanie",
  "Available in another language only": "Dostupné iba v inom jazyku",
  "Avoid distributing incident information to unrelated groups.":
    "Nešírte informácie o incidente nesúvisiacim skupinám.",
  "Back to portal": "Späť na portál",
  "Batch import processes multiple files. Check classification, language and metadata prepared for the batch, then review successes and failures. Start with a small representative batch before a large import.":
    "Dávkový import spracúva viac súborov. Overte zaradenie, jazyk a metadáta dávky a preskúmajte úspechy aj zlyhania. Pred veľkým importom začnite malou reprezentatívnou dávkou.",
  "Batch imports and notifications": "Dávkové importy a upozornenia",
  "Batch processing complete.": "Dávkové spracovanie je dokončené.",
  "Bearer token (optional)": "Token Bearer (voliteľný)",
  "Before approving a sensitive operation, check the version and effects on publication, permissions or deletion. Record a reasoned decision using the authorized account; do not bypass self-approval restrictions where applicable.":
    "Pred schválením citlivej operácie overte verziu a vplyv na publikáciu, práva či odstránenie. Oprávneným účtom zaznamenajte odôvodnené rozhodnutie; neobchádzajte platné zákazy schvaľovania vlastnej žiadosti.",
  "Before permanent deletion, check retention and legal hold, backup and authorization, then confirm only the intended document. Afterwards check removal of relevant files and retention of the expected audit record.":
    "Pred trvalým odstránením overte uchovávanie, právne pozastavenie, zálohu a oprávnenie. Potvrďte iba požadovaný dokument. Potom overte odstránenie súborov a zachovanie požadovaného auditu.",
  "Before using Advanced settings, identify an actually supported application key and its schema with an operator. Prefer the dedicated menu: Alert channels, Alert policy, Integrations, Storage or Directory.":
    "Pred použitím rozšírených nastavení overte s operátorom podporovaný kľúč aplikácie a jeho schému. Uprednostnite samostatnú ponuku: kanály, politika upozornení, integrácie, úložisko či adresár.",
  "Bookmarks / outline": "Záložky / osnova",
  Branding: "Vizuálna identita",
  "Branding configures portal information and logo. The FR / EN interface language remains independent from document language. Check desktop, tablet and mobile rendering after a visual change.":
    "Vizuálna identita nastavuje informácie a logo portálu. Jazyk rozhrania FR / EN / ES / SK je nezávislý od jazyka dokumentu. Po vizuálnej zmene overte počítač, tablet aj mobil.",
  Breadcrumb: "Navigačná cesta",
  "Briefly describe the issue…": "Stručne opíšte problém…",
  Browse: "Prehľadávať",
  "Bulk deletion failed.": "Hromadné odstránenie zlyhalo.",
  "Bulk operation applied and audited.":
    "Hromadná operácia bola vykonaná a zaznamenaná v audite.",
  "CA certificate": "Certifikát CA",
  "CA certificates": "Certifikáty CA",
  CLOSED: "UZAVRETÉ",
  Cancel: "Zrušiť",
  "Cancel editing": "Zrušiť úpravy",
  Cancelled: "Zrušené",
  "Caps Lock is on": "Caps Lock je zapnutý",
  Category: "Kategória",
  "Category English name": "Anglický názov kategórie",
  "Category French name": "Francúzsky názov kategórie",
  "Category pages": "Stránky kategórií",
  "Category slug": "Identifikátor kategórie",
  "Category space": "Priestor kategórie",
  "Centralize Docker JSON logs over TLS.":
    "Centralizujte záznamy Docker JSON cez TLS.",
  "Certificate imported.": "Certifikát bol importovaný.",
  Certificates: "Certifikáty",
  "Certificates expiring within 30 days": "Certifikáty s platnosťou do 30 dní",
  Change: "Zmeniť",
  "Change Active Directory": "Zmeniť Active Directory",
  "Change only the profile options offered.":
    "Meňte iba dostupné možnosti profilu.",
  "Change password": "Zmeniť heslo",
  "Change summary": "Súhrn zmien",
  "Changes apply immediately to group members.":
    "Zmeny sa okamžite uplatnia na členov skupiny.",
  Channel: "Kanál",
  "Check assignment, credential validity, redirect and document access; retain fallback sign-in.":
    "Overte priradenie, platnosť údajov, presmerovanie a prístup k dokumentom; zachovajte záložné prihlásenie.",
  "Check before retry": "Overte pred opakovaním",
  "Check classification and access with a user account.":
    "Overte zaradenie a prístup používateľským účtom.",
  "Check content and recipient groups before distributing a report.":
    "Pred distribúciou overte obsah správy a skupiny príjemcov.",
  "Check delivery history and actual receipt.":
    "Overte históriu doručovania a skutočné prijatie.",
  "Check editing, publishing and archiving permissions separately for the relevant spaces.":
    "Samostatne overte oprávnenia upravovať, publikovať a archivovať v príslušných priestoroch.",
  "Check editing, publishing and archiving without using an admin session as evidence.":
    "Overte úpravy, publikovanie a archiváciu bez použitia relácie správcu ako dôkazu.",
  "Check expiration and the complete chain without disabling TLS.":
    "Overte platnosť a celý reťazec bez vypnutia TLS.",
  "Check free space and test restoration outside production.":
    "Overte voľné miesto a obnovu mimo produkcie.",
  "Check metadata and access after restoration.":
    "Po obnovení overte metadáta a prístup.",
  "Check notification choice, scanning and state before publication.":
    "Pred publikovaním overte voľbu upozornení, kontrolu súboru a stav.",
  "Check sign-in, portal and administration screens on mobile.":
    "Overte prihlásenie, portál a administráciu na mobile.",
  "Check technical dependency availability and the storage information provided here.":
    "Overte dostupnosť technických závislostí a zobrazené informácie o úložisku.",
  "Check that the alert clears after resolution.":
    "Overte, že upozornenie po vyriešení zmizne.",
  "Check the actual destination and follow a test event in Observability. If no message arrives, check activation, channel, configuration, job and provider delivery in that order. Test thresholds in staging without generating errors or load in production.":
    "Overte skutočný cieľ a sledujte skúšobnú udalosť v sledovaní prevádzky. Pri chýbajúcej správe postupne overte aktiváciu, kanál, konfiguráciu, úlohu a doručenie poskytovateľom. Prahy testujte mimo produkcie bez vytvárania chýb či záťaže.",
  "Check the displayed account and sign-in method.":
    "Overte zobrazený účet a spôsob prihlásenia.",
  "Check the document, participants and due date; assign appropriate follow-up.":
    "Overte dokument, účastníkov a termín; priraďte vhodné sledovanie.",
  "Check the preview, save and verify sign-in, portal and administration. Test a narrow screen to check title readability and logo proportions without enlarging navigation buttons.":
    "Overte náhľad, uložte a skontrolujte prihlásenie, portál aj administráciu. Na úzkej obrazovke overte čitateľnosť nadpisu a proporcie loga bez zväčšovania navigácie.",
  "Check the requester response and effective access.":
    "Overte odpoveď žiadateľovi a skutočný prístup.",
  "Choose a category or section, then open your documents in the secure viewer.":
    "Vyberte kategóriu alebo sekciu a otvorte dokumenty v zabezpečenom prehliadači.",
  "Choose initial upload, metadata or new version according to the operation.":
    "Podľa operácie zvoľte prvé nahratie, metadáta alebo novú verziu.",
  "Choose the channel and enter its destination and available settings.":
    "Vyberte kanál, zadajte cieľ a dostupné nastavenia.",
  "Choose the moderator account or group.":
    "Vyberte účet alebo skupinu moderátorov.",
  "Choose the target type and enter its settings.":
    "Vyberte typ cieľa a zadajte nastavenia.",
  Clean: "Čisté",
  "Clear my history": "Vymazať moju históriu",
  "Clear search": "Vymazať vyhľadávanie",
  "Click New category, select Information technology, enter Procédures / Procedures and leave the parent category empty to create a root category.":
    "Kliknite na Nová kategória, zvoľte informačné technológie, zadajte Procédures / Procedures a ponechajte nadradenú kategóriu prázdnu pre koreňovú kategóriu.",
  "Client authentication": "Autentifikácia klienta",
  "Client secret currently. Certificates are not supported by the current SSO proxy.":
    "Aktuálne tajomstvo klienta. Súčasný proxy SSO nepodporuje certifikáty.",
  Close: "Zavrieť",
  "Close my workspace": "Zavrieť môj pracovný priestor",
  "Close navigation": "Zavrieť navigáciu",
  Closed: "Uzavreté",
  "Collect private metrics and create dashboards.":
    "Zbierajte súkromné metriky a vytvorte prehľady.",
  Comfortable: "Pohodlné",
  "Comma-separated groups": "Skupiny oddelené čiarkou",
  Comment: "Komentár",
  Compact: "Kompaktné",
  Compare: "Porovnať",
  "Compare counters with the relevant lists.":
    "Porovnajte počítadlá s príslušnými zoznamami.",
  "Compare with the previous version": "Porovnať s predchádzajúcou verziou",
  "Compensating control": "Kompenzačné opatrenie",
  "Complete examples and alert rules are in deploy/monitoring.":
    "Úplné príklady a pravidlá upozornení sú v deploy/monitoring.",
  Completed: "Dokončené",
  Configuration: "Konfigurácia",
  "Configuration and use": "Konfigurácia a používanie",
  "Configuration copied.": "Konfigurácia bola skopírovaná.",
  "Configuration saved.": "Konfigurácia bola uložená.",
  "Configure TLS and the CA chain for LDAPS.":
    "Nastavte TLS a reťazec CA pre LDAPS.",
  "Configure a directory connection with its server, search scope and dedicated service account. Use the available tests before synchronization. The account should only have the permissions required to read the directory.":
    "Nastavte server adresára, rozsah vyhľadávania a samostatný služobný účet. Pred synchronizáciou použite dostupné testy. Účet smie mať iba práva potrebné na čítanie adresára.",
  "Configure on the ISMS server": "Nastavte na serveri ISMS",
  "Configure tenant, client and client secret server-side, then deploy the SSO proxy configuration.":
    "Nastavte nájomníka, klienta a tajomstvo klienta na serveri, potom nasaďte konfiguráciu proxy SSO.",
  "Configured moderators": "Nastavení moderátori",
  Confirm: "Potvrdiť",
  "Confirm MFA": "Potvrdiť MFA",
  "Confirm action": "Potvrdiť akciu",
  "Confirm and apply": "Potvrdiť a použiť",
  "Confirm approval": "Potvrdiť schválenie",
  "Confirm lifetime": "Potvrdiť trvalý prístup",
  "Confirm rejection": "Potvrdiť zamietnutie",
  "Connection interrupted. Try again.":
    "Spojenie bolo prerušené. Skúste znova.",
  "Connector saved.": "Konektor bol uložený.",
  "Connector status": "Stav konektora",
  "Connector updated.": "Konektor bol aktualizovaný.",
  "Connector {0} is disabled. Automatic synchronization and LDAP sign-in are stopped.":
    "Konektor {0} je vypnutý. Automatická synchronizácia a prihlásenie LDAP sú zastavené.",
  Connectors: "Konektory",
  "Consolidate incidents, resolutions, and lessons learned for each year.":
    "Zhrňte incidenty, riešenia a získané poznatky za každý rok.",
  Contained: "Zadržané",
  "Content and access": "Obsah a prístup",
  "Content summary": "Súhrn obsahu",
  "Continue with Microsoft": "Pokračovať cez Microsoft",
  "Copy configuration": "Skopírovať konfiguráciu",
  "Copy link": "Skopírovať odkaz",
  Correlation: "Korelácia",
  "Could not refresh: ": "Aktualizácia sa nepodarila: ",
  Create: "Vytvoriť",
  "Create a space": "Vytvoriť priestor",
  "Create an exception": "Vytvoriť výnimku",
  "Create category": "Vytvoriť kategóriu",
  "Create document spaces, then categories and subcategories. French and English labels describe classification; they do not change file language. Define a stable structure before a large import.":
    "Vytvorte priestory dokumentov, kategórie a podkategórie. Francúzske a anglické názvy opisujú zaradenie, nemenia jazyk súboru. Pred veľkým importom určte stabilnú štruktúru.",
  "Create or open the report for the relevant period.":
    "Vytvorte alebo otvorte správu pre príslušné obdobie.",
  "Create review": "Vytvoriť revíziu",
  "Create snapshot": "Vytvoriť snímku",
  "Create the application in Entra and configure its credentials on the server. This menu displays SSO status and provides diagnostics; it does not save credentials. The current SSO proxy uses a client secret and does not support client certificate authentication.":
    "Vytvorte aplikáciu Entra a nastavte jej prihlasovacie údaje na serveri. Táto ponuka zobrazuje stav SSO a diagnostiku, neukladá tajomstvá. Súčasný proxy SSO používa tajomstvo klienta, nepodporuje klientsky certifikát.",
  "Create the space with its FR and EN names.":
    "Vytvorte priestor s názvami FR a EN.",
  Creation: "Vytvorenie",
  Critical: "Kritické",
  "Critical incidents": "Kritické incidenty",
  "Cumulative incidents": "Celkový počet incidentov",
  "Current password": "Aktuálne heslo",
  "Current selection": "Aktuálny výber",
  "Current session identity": "Identita aktuálnej relácie",
  Dashboard: "Prehľad",
  Date: "Dátum",
  "Decide, track and review the history of requests.":
    "Rozhodujte, sledujte a prezerajte históriu žiadostí.",
  "Decision by": "Rozhodnutie prijal",
  "Decision comment": "Komentár k rozhodnutiu",
  "Decision evidence": "Dôkaz rozhodnutia",
  "Decode JSON events, correlate and generate SIEM alerts.":
    "Dekódujte udalosti JSON, korelujte ich a vytvárajte upozornenia SIEM.",
  Default: "Predvolené",
  "Define document managers and their scope. They have a dedicated document management workspace rather than access to all administrative settings.":
    "Určte správcov dokumentov a ich rozsah. Majú samostatný pracovný priestor pre dokumenty, nie všetky administratívne nastavenia.",
  "Define failure and denial thresholds, then choose a configured channel.":
    "Určte prahy zlyhaní a zamietnutí a vyberte nastavený kanál.",
  "Define permissions and duration before accepting, or justify rejection.":
    "Pred prijatím určte práva a trvanie alebo odôvodnite zamietnutie.",
  Delayed: "Oneskorené",
  Delete: "Odstrániť",
  "Delete all": "Odstrániť všetko",
  "Delete category {0}? Associated documents will be kept without a category.":
    "Odstrániť kategóriu {0}? Priradené dokumenty zostanú bez kategórie.",
  "Delete permanently": "Trvalo odstrániť",
  "Delete this administrator?": "Odstrániť tohto správcu?",
  "Delete this annual report?": "Odstrániť túto ročnú správu?",
  "Delete this certificate?": "Odstrániť tento certifikát?",
  "Delete this document?": "Odstrániť tento dokument?",
  "Delete this rule?": "Odstrániť toto pravidlo?",
  "Delete view": "Odstrániť zobrazenie",
  "Deleted documents can be restored or permanently deleted.":
    "Odstránené dokumenty možno obnoviť alebo trvalo odstrániť.",
  "Deletes all synchronized groups and their access rules before configuring another directory. Locally added groups are preserved.":
    "Pred nastavením nového adresára odstráni všetky synchronizované skupiny a pravidlá prístupu. Miestne pridané skupiny zostanú zachované.",
  "Deleting…": "Odstraňuje sa…",
  "Deletion failed.": "Odstránenie zlyhalo.",
  Density: "Hustota",
  "Describe what changed in this version.": "Opíšte zmeny v tejto verzii.",
  Description: "Popis",
  "Destruction request after retention":
    "Žiadosť o zničenie po uplynutí uchovávania",
  "Destruction requested": "Požadované zničenie",
  Details: "Podrobnosti",
  "Detected anomalies": "Zistené anomálie",
  "Detected groups": "Zistené skupiny",
  "Detecting your Microsoft session…": "Zisťuje sa vaša relácia Microsoft…",
  "Direct AD sign-in": "Priame prihlásenie AD",
  "Directory synchronization failed.": "Synchronizácia adresára zlyhala.",
  "Directory unavailable. Use manual entry.":
    "Adresár nie je dostupný. Použite ručné zadanie.",
  Disable: "Vypnúť",
  Disabled: "Vypnuté",
  "Discard pending items? Uploaded documents will be kept.":
    "Zahodiť čakajúce položky? Nahrané dokumenty zostanú zachované.",
  "Discard unsaved changes?": "Zahodiť neuložené zmeny?",
  Display: "Zobrazenie",
  "Display mode": "Režim zobrazenia",
  "Display name": "Zobrazované meno",
  "Display preferences": "Predvoľby zobrazenia",
  "Distinguish operational alerts, publication notifications and review reminders. This screen's policy concerns operations; it does not replace reader ACLs, the upload notification choice or review participants.":
    "Rozlišujte prevádzkové upozornenia, oznámenia publikácie a pripomienky revízie. Táto politika rieši prevádzku, nenahrádza ACL čitateľov, voľbu upozornenia pri nahratí ani účastníkov revízie.",
  "Do not confuse a published annual report with an active incident case. Avoid credentials, secrets, personal addresses and raw evidence in reports intended for a broad audience.":
    "Publikovaná ročná správa nie je aktívny incident. V správach pre široké publikum neuvádzajte prihlasovacie údaje, tajomstvá, osobné adresy ani surové dôkazy.",
  "Do not create a guessed key or raw secret to bypass a missing form. Specialized APIs handle validation and encryption; the generic JSON editor is not a secrets vault.":
    "Nevytvárajte odhadnutý kľúč ani surové tajomstvo na obídenie chýbajúceho formulára. Špecializované API vykonávajú validáciu a šifrovanie; editor JSON nie je trezor.",
  "Do not delete volumes or data to resolve a red indicator.":
    "Neodstraňujte zväzky ani údaje kvôli červenému indikátoru.",
  "Do not grant administrator privileges to reveal moderator document actions. Test with the actual moderator account, not an administrator retaining broader rights.":
    "Neudeľujte správcovské práva kvôli zobrazeniu akcií moderátora. Overujte skutočným účtom moderátora, nie správcom so širšími právami.",
  "Do not import a PFX containing a private key or a secret. The LDAPS CA certificate, HTTPS certificate and SSO credentials serve three distinct purposes. Never disable TLS validation to bypass a chain or name error.":
    "Neimportujte PFX so súkromným kľúčom ani tajomstvo. CA pre LDAPS, certifikát HTTPS a údaje SSO majú odlišné účely. Nevypínajte overenie TLS na obídenie chyby reťazca či názvu.",
  "Do not make the bucket public. Selecting a new target does not move existing files. Do not delete a mount, bucket or volume still referenced; also retain keys needed to restore encrypted settings, outside the repository.":
    "Nezverejňujte bucket. Výber nového cieľa nepresúva existujúce súbory. Neodstraňujte používané pripojenie, bucket ani zväzok. Mimo repozitára uchovajte aj kľúče na obnovu šifrovaných nastavení.",
  "Do not reset a local password to resolve an SSO issue.":
    "Neresetujte miestne heslo kvôli problému SSO.",
  "Do not run docker compose down -v, purge Redis or delete PostgreSQL files to clear an alert. Green readiness does not test the entire SSO, ACL and email delivery workflow.":
    "Nepoužívajte docker compose down -v, nevyprázdňujte Redis ani nemažte súbory PostgreSQL. Zelená pripravenosť neoveruje celý tok SSO, ACL a doručovania pošty.",
  "Do not send email": "Neodosielať e-mail",
  "Do not send email notifications": "Neodosielať e-mailové upozornenia",
  "Do not send email notifications for this upload or publication":
    "Neodosielať e-mailové upozornenia pre toto nahratie alebo publikovanie",
  "Do not send email notifications for this upload or publication suppresses publication announcements for the relevant document. Check this choice before importing; do not confuse it with security alerts or review notifications.":
    "Voľba Neodosielať e-mailové upozornenia pre toto nahratie alebo publikovanie potlačí oznámenie publikácie dokumentu. Overte ju pred importom; nie je to vypnutie bezpečnostných upozornení ani revízií.",
  "Do not treat enabling this policy as subscribing every user to every document. Operational alerts should target monitoring owners; check the audience before enabling.":
    "Zapnutie politiky neprihlasuje každého na všetky dokumenty. Prevádzkové upozornenia smerujte zodpovedným osobám a pred zapnutím overte príjemcov.",
  "Do not use an image containing sensitive data as the logo. Keep a copy of previous branding to revert; this page configures neither DNS, HTTPS nor SSO.":
    "Nepoužívajte logo s citlivými údajmi. Uchovajte predchádzajúcu identitu pre návrat; táto stránka nenastavuje DNS, HTTPS ani SSO.",
  Document: "Dokument",
  "Document data and files must be backed up together. The trash does not replace backups or restoration testing.":
    "Metadáta a súbory dokumentov zálohujte spolu. Kôš nenahrádza zálohy ani testovanie obnovy.",
  "Document explorer": "Prieskumník dokumentov",
  "Document filters": "Filtre dokumentov",
  "Document import": "Import dokumentov",
  "Document information": "Informácie o dokumente",
  "Document issue report": "Nahlásenie problému s dokumentom",
  "Document language": "Jazyk dokumentu",
  "Document management limited to your effective permissions.":
    "Správa dokumentov je obmedzená vašimi skutočnými právami.",
  "Document notifications, reviews and operational alerts correspond to different events. Configure each channel in its own screen: SMTP server or Microsoft Graph integration according to available configuration, then Teams, Slack or webhook as needed.":
    "Upozornenia na dokumenty, revízie a prevádzkové udalosti sú samostatné. Každý kanál nastavte v príslušnej ponuke: SMTP alebo Microsoft Graph podľa dostupnej konfigurácie, potom prípadne Teams, Slack či webhook.",
  "Document pagination": "Stránkovanie dokumentov",
  "Document portal": "Dokumentový portál",
  "Document publication": "Publikovanie dokumentu",
  "Document review": "Revízia dokumentu",
  "Document spaces": "Dokumentové priestory",
  "Document storage": "Úložisko dokumentov",
  "Document trash": "Kôš dokumentov",
  "Document updated.": "Dokument bol aktualizovaný.",
  "Document: {0}": "Dokument: {0}",
  "Documentary evidence": "Dokumentové dôkazy",
  Documents: "Dokumenty",
  "Documents and access": "Dokumenty a prístup",
  "Documents are temporarily unavailable.": "Dokumenty sú dočasne nedostupné.",
  Domain: "Doména",
  Done: "Hotovo",
  "Dormant accounts": "Neaktívne účty",
  "Dormant accounts (90d)": "Neaktívne účty (90 dní)",
  Download: "Stiahnuť",
  "Download attachment": "Stiahnuť prílohu",
  "Download configuration": "Stiahnuť konfiguráciu",
  "Download the generated configuration from the tool's entry. Also use the available Prometheus alert rules, Wazuh agent configuration and sample events, or Syslog Docker TLS example. Operational examples live in deploy/monitoring.":
    "Stiahnite generovanú konfiguráciu zo záznamu nástroja. Použite aj pravidlá Prometheus, konfiguráciu agenta Wazuh a vzorové udalosti alebo príklad Syslog Docker TLS. Prevádzkové príklady sú v deploy/monitoring.",
  Draft: "Koncept",
  "Due date": "Termín",
  "E-mail": "E-mail",
  "E.g. contractor@example.com": "Napr. contractor@example.com",
  Edit: "Upraviť",
  "Edit / new version": "Upraviť / nová verzia",
  "Edit and upload a new version": "Upraviť a nahrať novú verziu",
  "Edit category": "Upraviť kategóriu",
  "Edit connector": "Upraviť konektor",
  "Edit metadata": "Upraviť metadáta",
  "Edit metadata to correct the title, description, language or category without uploading a new file. Check the chosen language and classification after saving.":
    "Upravte názov, popis, jazyk či kategóriu bez nahratia nového súboru. Po uložení overte zvolený jazyk a zaradenie.",
  "Edit report": "Upraviť správu",
  "Editable matrix and preview": "Upraviteľná matica a náhľad",
  "Email and alert channels": "E-mailové a výstražné kanály",
  "Email attribute": "Atribút e-mailu",
  "Email delivery": "Doručovanie e-mailov",
  "Email history pagination": "Stránkovanie histórie e-mailov",
  "Email notifications": "E-mailové upozornenia",
  "Email retry queued.": "Opakované odoslanie e-mailu bolo zaradené do frontu.",
  "Email template": "Šablóna e-mailu",
  Enable: "Zapnúť",
  "Enable after validation": "Zapnúť po overení",
  "Enable external alerts": "Zapnúť externé upozornenia",
  "Enable external alerts if needed.":
    "V prípade potreby zapnite externé upozornenia.",
  Enabled: "Zapnuté",
  "English name": "Anglický názov",
  "Enter a justification of at least three characters and, when needed, start and expiry. Empty expiry means permanent access. For a group, check members and nested group effects before confirming.":
    "Zadajte odôvodnenie s aspoň tromi znakmi, prípadne začiatok a koniec platnosti. Prázdny koniec znamená trvalý prístup. Pred potvrdením skupiny overte členov a účinky vnorených skupín.",
  "Enter a justification of at least three characters.":
    "Zadajte odôvodnenie s aspoň tromi znakmi.",
  "Enter at least two characters.": "Zadajte aspoň dva znaky.",
  "Enter content and select audience groups.":
    "Zadajte obsah a vyberte skupiny príjemcov.",
  "Enter endpoint, region, bucket and prefix; select Path-style if your S3 service requires it. Enter the access key and secret in the protected fields. A native Azure Blob endpoint is not automatically an S3-compatible endpoint.":
    "Zadajte koncový bod, región, bucket a predponu; ak to S3 vyžaduje, vyberte Path-style. Kľúč a tajomstvo zadávajte do chránených polí. Natívny koncový bod Azure Blob nie je automaticky kompatibilný so S3.",
  "Enter language, space, category, title and description; for a new file, add the change summary.":
    "Zadajte jazyk, priestor, kategóriu, názov a popis; pri novom súbore pridajte súhrn zmien.",
  "Enter server, port, search base and service account.":
    "Zadajte server, port, základ vyhľadávania a služobný účet.",
  "Enter the address and available credentials; check network access.":
    "Zadajte adresu a dostupné prihlasovacie údaje; overte sieťový prístup.",
  "Enter the available information and logo.":
    "Zadajte dostupné informácie a logo.",
  "Enter the validated key and its complete value, then save. Check target behavior and whether that setting requires reload or redeployment. Successfully saving JSON does not prove the application uses that key.":
    "Zadajte overený kľúč a úplnú hodnotu a uložte. Overte správanie cieľa a potrebu obnovenia služby či nasadenia. Uloženie JSON nedokazuje, že aplikácia kľúč používa.",
  "Enter your credentials to access your documents.":
    "Zadajte prihlasovacie údaje pre prístup k dokumentom.",
  "Entra ID configuration": "Konfigurácia Entra ID",
  "Entra application": "Aplikácia Entra",
  "Entra mode": "Režim Entra",
  Error: "Chyba",
  Event: "Udalosť",
  "Every detected member of this group will receive full administrator rights.":
    "Každý zistený člen tejto skupiny získa plné práva správcu.",
  "Evidence may contain sensitive data. Check it can be viewed after upload; a saved decision comment does not guarantee successful attachment upload. Scheduling a review is not a decision, and retention is not a backup.":
    "Dôkazy môžu obsahovať citlivé údaje. Po nahratí overte zobrazenie; uložený komentár nezaručuje nahratie prílohy. Naplánovanie revízie nie je rozhodnutie a uchovávanie nie je záloha.",
  "Example values and commands": "Príklady hodnôt a príkazov",
  "Examples are values to adapt, not API commands to execute. Do not publish secrets in descriptions or supporting evidence. SMTP or Graph acceptance does not prove message receipt: check delivery errors and the recipient mailbox.":
    "Príklady treba prispôsobiť, nie spustiť ako príkazy API. Nezverejňujte tajomstvá v popisoch ani dôkazoch. Prijatie SMTP či Graph nedokazuje doručenie: overte chyby a schránku príjemcu.",
  "Exception register": "Register výnimiek",
  "Expand viewer": "Rozbaliť prehliadač",
  Expired: "Platnosť vypršala",
  Expires: "Platnosť do",
  "Expires ": "Platnosť do ",
  Expiry: "Koniec platnosti",
  "Explain rejection": "Vysvetliť zamietnutie",
  "Export CSV": "Export CSV",
  "Export JSON": "Export JSON",
  "Export dated CSV": "Export CSV s dátumom",
  "Export only when necessary and protect the file.":
    "Exportujte iba v prípade potreby a chráňte súbor.",
  "Export signed snapshot": "Export podpísanej snímky",
  "External collection unverified": "Externý zber neoverený",
  Failed: "Zlyhalo",
  File: "Súbor",
  "File language": "Jazyk súborov",
  "Filter Overdue, In progress or Completed. An authorized administrator or moderator approves or rejects with a decision comment. Optional JPEG/PNG evidence is limited to 2 MiB. Check author, date, comment, document state after rejection and next due date after approval.":
    "Filtrujte položky po termíne, prebiehajúce či dokončené. Oprávnený správca alebo moderátor schváli alebo zamietne s komentárom. Voliteľný dôkaz JPEG/PNG má limit 2 MiB. Overte autora, dátum, komentár, stav po zamietnutí a ďalší termín po schválení.",
  "Filter administrators": "Filtrovať správcov",
  "Filter and sort": "Filtrovanie a zoradenie",
  "Filter reviews": "Filtrovať revízie",
  "Final state": "Konečný stav",
  "Find a document": "Nájsť dokument",
  "Find a menu": "Nájsť ponuku",
  "Find the event around the time of the issue.":
    "Vyhľadajte udalosť v čase problému.",
  "Find the portal’s essential features and immediately verify your access.":
    "Nájdite hlavné funkcie portálu a ihneď overte prístup.",
  "Find your documents, requests and preferences.":
    "Nájdite svoje dokumenty, žiadosti a predvoľby.",
  "First configure and test the channel in Alert channels. In Alert policy, select that channel, enable and save the policy. Enabling without a working destination guarantees no delivery.":
    "Najskôr nastavte a overte kanál v kanáloch upozornení. V politike vyberte kanál, zapnite a uložte politiku. Aktivácia bez funkčného cieľa nezaručuje doručenie.",
  "First select an AD group from the results.":
    "Najskôr vyberte skupinu AD z výsledkov.",
  "First select an AD user from the results.":
    "Najskôr vyberte používateľa AD z výsledkov.",
  "Fit to width": "Prispôsobiť šírke",
  "Fit whole page": "Zobraziť celú stránku",
  "For LDAPS, verify the server name, certificate and trust chain. Review synchronization errors if groups or members are missing. Do not disable TLS validation to hide a certificate error.":
    "Pre LDAPS overte názov servera, certifikát a reťazec dôvery. Pri chýbajúcich skupinách či členoch preskúmajte chyby synchronizácie. Nevypínajte overenie TLS kvôli skrytiu chyby certifikátu.",
  "For Microsoft Graph, use a dedicated sending application separate from SSO, with application Mail.Send permission and administrator consent. Configure Exchange restrictions for the sender mailbox. Upload the public certificate to Entra; its matching private key stays in protected ISMS configuration.":
    "Pre Microsoft Graph použite samostatnú odosielaciu aplikáciu, nie SSO, s oprávnením aplikácie Mail.Send a súhlasom správcu. V Exchange obmedzte schránku odosielateľa. Verejný certifikát nahrajte do Entra; súkromný kľúč patrí do chránenej konfigurácie ISMS.",
  "For PostgreSQL, check connectivity and disk; for Redis, connectivity and the job queue; for ClamAV, availability and signatures; for storage, mounts and permissions. After recovery, check readiness and then a test viewing or upload operation.":
    "Pre PostgreSQL overte spojenie a disk, pre Redis spojenie a front úloh, pre ClamAV dostupnosť a signatúry, pre úložisko pripojenia a práva. Po obnove overte pripravenosť a skúšobné prezeranie či nahratie.",
  "For SKIPPED, check the upload notification choice, enabled event, recipient ACLs and mail attributes. For FAILED, resolve the cause and retry only the relevant delivery. For ACCEPTED, check provider trace, quarantine and recipient mailbox.":
    "Pri SKIPPED overte voľbu upozornenia pri nahratí, zapnutú udalosť, ACL príjemcov a atribút mail. Pri FAILED odstráňte príčinu a opakujte iba príslušné doručenie. Pri ACCEPTED overte stopu poskytovateľa, karanténu a schránku.",
  "For SMB, an operator first mounts the share using SMB 3.x on the host and makes it available inside the container under /data/smb. In the interface, enter the mount name, for example documents; this field is neither a UNC URL nor a password.":
    "Pre SMB operátor najskôr pripojí zdieľanie pomocou SMB 3.x na hostiteľovi a sprístupní ho v kontajneri pod /data/smb. V rozhraní zadajte názov pripojenia, napr. documents; pole nie je adresa UNC ani heslo.",
  "For Teams, Slack or a generic webhook, enter an HTTPS URL obtained from the receiving service. The generic webhook can use a Bearer token. Save and test one channel at a time, then verify the message in the target tool.":
    "Pre Teams, Slack či všeobecný webhook zadajte HTTPS URL prijímajúcej služby. Všeobecný webhook môže používať token Bearer. Uložte a testujte jeden kanál naraz a overte správu v cieľovom nástroji.",
  "For a PEM file on a Linux host with OpenSSL installed, the commands below check metadata, then the chain and DNS name. The second test should return a zero TLS verification code; it does not test LDAP bind.":
    "Pri PEM na Linuxe s OpenSSL uvedené príkazy overia metadáta, potom reťazec a DNS názov. Druhý test má vrátiť nulový overovací kód TLS; neoveruje prihlásenie LDAP bind.",
  "For a category or language change, search the document and metadata action. For a sign-in incident, correlate access denials with SSO/AD diagnostics and technical logs without distributing session tokens.":
    "Pri zmene kategórie či jazyka vyhľadajte dokument a operáciu metadát. Pri chybe prihlásenia prepojte zamietnutia s diagnostikou SSO/AD a záznamami bez zdieľania tokenov relácie.",
  "For a local account, run Configure MFA, add the TOTP key to an authenticator and confirm a six-digit code. Check a new sign-in before closing your session. For Entra, MFA is controlled by tenant policies.":
    "Pri miestnom účte nastavte MFA, pridajte kľúč TOTP do autentifikátora a potvrďte šesťmiestnym kódom. Pred zatvorením relácie overte nové prihlásenie. V Entra riadia MFA politiky nájomníka.",
  "For a local administrator, use the form with current and new passwords. For AD/Entra, change the password through the directory or identity provider, not by creating an equivalent local password.":
    "Miestny správca použije formulár aktuálneho a nového hesla. Pre AD/Entra zmeňte heslo v adresári či u poskytovateľa identity, nie vytvorením rovnakého miestneho hesla.",
  "For a report, distinguish internal comments from the requester response. After processing, check request status, the actual applied result, audit record and notification. A sent response alone is not an ACL change.":
    "Pri hlásení oddeľte interné komentáre od odpovede žiadateľovi. Po spracovaní overte stav, skutočne uplatnený výsledok, audit a upozornenie. Odoslaná odpoveď sama nemení ACL.",
  "For a silent initial import, select Do not send email notifications for this upload or publication. Leave it unchecked when a document notification is wanted; recipients also depend on their permissions and delivery configuration.":
    "Pri tichom prvom importe vyberte Neodosielať e-mailové upozornenia pre toto nahratie alebo publikovanie. Ak chcete oznámenie, ponechajte voľbu vypnutú; príjemcovia závisia aj od práv a nastavení doručovania.",
  "For an outage, open Service health. For processing delays or missing email, open Observability. To change a recipient or threshold, use Alert channels or Alert policy.":
    "Pri výpadku otvorte stav služieb, pri oneskorení či chýbajúcom e-maile sledovanie prevádzky. Príjemcu alebo prah meňte v kanáloch či politike upozornení.",
  "For missing email, interpret its status: WAITING awaits the worker, ACTIVE is processing, DELAYED is deferred, FAILED has failed, SKIPPED was not sent and ACCEPTED was accepted by the provider. Also check attempts and error details.":
    "Pri chýbajúcom e-maile vyhodnoťte stav: WAITING čaká na worker, ACTIVE sa spracúva, DELAYED je odložený, FAILED zlyhal, SKIPPED sa neodoslal a ACCEPTED prijal poskytovateľ. Overte aj pokusy a podrobnosti chyby.",
  "For viewing access, select Show menu, Read, Search and Preview. Leave Download and management permissions unchecked. Add a justification and save.":
    "Pre prezeranie zvoľte Zobraziť ponuku, Čítať, Vyhľadávať a Náhľad. Sťahovanie a správu ponechajte vypnuté. Pridajte odôvodnenie a uložte.",
  Framework: "Rámec",
  French: "Francúzština",
  "French name": "Francúzsky názov",
  "Frequent actions": "Časté akcie",
  "Friendly name": "Zobrazovaný názov",
  "From the Windows certificate console, export the public root and issuing CA certificates needed for the LDAPS chain, without private keys. The domain controller certificate must contain its FQDN and Server Authentication usage.":
    "Z konzoly certifikátov Windows exportujte verejné koreňové a vydávajúce CA potrebné pre LDAPS bez súkromných kľúčov. Certifikát doménového kontroléra musí obsahovať FQDN a použitie Server Authentication.",
  "Full year": "Celý rok",
  "Go directly to the main ISMS management areas.":
    "Prejdite priamo do hlavných oblastí správy ISMS.",
  "Governance sections": "Sekcie riadenia",
  "Grant only necessary capabilities and check any category restrictions. Reading and downloading are independent. Temporary access, anomalies and snapshots are tracked in access governance tools.":
    "Udeľte iba potrebné oprávnenia a overte obmedzenia kategórií. Čítanie a sťahovanie sú samostatné. Dočasný prístup, anomálie a snímky sledujú nástroje riadenia prístupov.",
  "Granted permissions": "Udelené oprávnenia",
  Group: "Skupina",
  "Group attribute": "Atribút skupiny",
  "Group deleted.": "Skupina bola odstránená.",
  "Group filter": "Filter skupín",
  "Group imported from Active Directory.":
    "Skupina bola importovaná z Active Directory.",
  "Group name": "Názov skupiny",
  "Group pagination": "Stránkovanie skupín",
  "Grouped publication summary": "Súhrn hromadnej publikácie",
  "Groups authorized to view the report": "Skupiny oprávnené čítať správu",
  "Groups found in Active Directory": "Skupiny nájdené v Active Directory",
  "Groups recognized by the application": "Skupiny rozpoznané aplikáciou",
  "Groups to resynchronize": "Skupiny na opätovnú synchronizáciu",
  Guides: "Príručky",
  "HTTPS webhook URL": "URL webhooku HTTPS",
  Help: "Pomocník",
  "Help topics": "Témy pomocníka",
  "Hide navigation": "Skryť navigáciu",
  "Hide submenus": "Skryť podponuky",
  High: "Vysoké",
  "High contrast": "Vysoký kontrast",
  History: "História",
  Home: "Domov",
  "IDs and secret": "Identifikátory a tajomstvo",
  IN_REVIEW: "V REVÍZII",
  "IP address": "IP adresa",
  "ISMS Administrator": "Správca ISMS",
  "ISMS Portal centralizes documents and their governance. Users view authorized content; moderators manage documents according to their effective permissions; administrators configure the portal, access and operations.":
    "ISMS Portal centralizuje dokumenty a ich riadenie. Používatelia čítajú oprávnený obsah, moderátori spravujú dokumenty podľa účinných práv a správcovia nastavujú portál, prístup a prevádzku.",
  "ISMS Portal help": "Pomocník ISMS Portal",
  "ISMS governance": "Riadenie ISMS",
  "ISMS help center": "Centrum pomoci ISMS",
  "ISMS response:": "Odpoveď ISMS:",
  Identifier: "Identifikátor",
  "Identify the document and confirm the intended action.":
    "Identifikujte dokument a potvrďte požadovanú akciu.",
  "Identify the exact key and its expected effect.":
    "Určte presný kľúč a očakávaný účinok.",
  "Identify the failing dependency and review its technical logs.":
    "Určte zlyhávajúcu závislosť a overte jej technické záznamy.",
  "Identify the issuer of the directory certificate.":
    "Určte vydavateľa certifikátu adresára.",
  "Identify the period, user and resource to examine.":
    "Určte obdobie, používateľa a prostriedok na preskúmanie.",
  Identity: "Identita",
  "Identity and sign-in": "Identita a prihlásenie",
  "Identity source": "Zdroj identity",
  "If MFA is offered, complete activation and retain recovery methods.":
    "Ak je dostupné MFA, dokončite aktiváciu a uchovajte spôsoby obnovenia.",
  "If email is missing: check recipients, job queue, provider errors and mail filtering.":
    "Pri chýbajúcom e-maile overte príjemcov, front úloh, chyby poskytovateľa a filtrovanie pošty.",
  "If export is necessary, limit it to the authorized period and purpose. Store it in a protected location with required retention, and compare the result with actual resource state.":
    "Export obmedzte na oprávnené obdobie a účel. Uložte ho na chránené miesto s požadovaným uchovávaním a porovnajte so skutočným stavom prostriedkov.",
  "If membership comes through a nested group, enable nested group resolution in the connector and test the result. Sign the test account in again to verify effective permissions.":
    "Pri vnorenej skupine zapnite ich rozlíšenie v konektore a overte výsledok. Znova prihláste skúšobný účet a overte účinné práva.",
  "If no members appear, check the LDAP scope and latest synchronization.":
    "Ak chýbajú členovia, overte rozsah LDAP a poslednú synchronizáciu.",
  "If unsuccessful: check DNS, connectivity, certificate, DN and service account permissions.":
    "Pri neúspechu overte DNS, spojenie, certifikát, DN a práva služobného účtu.",
  Implemented: "Zavedené",
  "Implemented controls": "Zavedené opatrenia",
  "Implicit TLS (port 465)": "Implicitné TLS (port 465)",
  Import: "Importovať",
  "Import a batch": "Importovať dávku",
  "Import progress": "Priebeh importu",
  "Import the required CA certificates.":
    "Importujte požadované certifikáty CA.",
  "Important: ": "Dôležité: ",
  "In Access rules, click Add rule and select the ISMS-IT-Readers group and Information technology space.":
    "V pravidlách prístupu kliknite na Pridať pravidlo a vyberte skupinu ISMS-IT-Readers a priestor informačných technológií.",
  "In Active Directory groups, search for the group and check its DN, active state and synchronization date. Then use its entry in an access rule.":
    "V skupinách Active Directory vyhľadajte skupinu a overte DN, aktívny stav a dátum synchronizácie. Potom ju použite v pravidle prístupu.",
  "In Active Directory groups, verify the synchronized ISMS-IT-Readers group. In Access rules, associate that group with the Information technology space, then test with a standard group member.":
    "V skupinách Active Directory overte synchronizovanú ISMS-IT-Readers. V pravidlách prístupu ju prepojte s priestorom informačných technológií a overte bežným členom skupiny.",
  "In Active Directory, create an ISMS-IT-Readers security group in the Groups OU and add a standard test account. This operation takes place in the directory, not by creating an ISMS menu.":
    "V Active Directory vytvorte bezpečnostnú skupinu ISMS-IT-Readers v OU Groups a pridajte bežný skúšobný účet. Operácia sa vykonáva v adresári, nie vytvorením ponuky ISMS.",
  "In Administrator accounts, choose a local account, an AD user found in the directory or an AD group selected from results. For AD, verify identity and actual mail before granting access; do not just enter a similar-looking account name.":
    "V účtoch správcov vyberte miestny účet, používateľa AD z adresára alebo skupinu z výsledkov. Pri AD pred udelením prístupu overte identitu a skutočný e-mail; nestačí podobné meno.",
  "In Administrator profile, check your identity and authentication method, then update the available display name and photo. These settings do not change AD groups or administrative privileges.":
    "V profile správcu overte identitu a spôsob prihlásenia a aktualizujte dostupné zobrazované meno a fotografiu. Tieto nastavenia nemenia skupiny AD ani práva správcu.",
  "In Alert channels, configure SMTP separately from SSO. For a STARTTLS relay, enter host, port 587, username, password, sender and comma-separated recipients. For port 465, use direct TLS as required by the relay; do not confuse direct TLS with STARTTLS.":
    "V kanáloch upozornení nastavte SMTP oddelene od SSO. Pre STARTTLS zadajte hostiteľa, port 587, meno, heslo, odosielateľa a príjemcov oddelených čiarkou. Pre port 465 použite priame TLS podľa relé; nie je to STARTTLS.",
  "In Audit log, start with issue time, identity and resource. Apply available filters and examine action, result and timestamp; record a correlation identifier when available.":
    "V audite začnite časom problému, identitou a prostriedkom. Filtrujte akciu, výsledok a čas; zaznamenajte dostupný identifikátor korelácie.",
  "In Authentication, add a Web platform and the portal's exact HTTPS URI followed by /oauth2/callback. Use this same URI for the portal, /admin and /moderator; do not create /admin/oauth2/callback. The current flow uses authorization code with PKCE, not implicit flow.":
    "V Authentication pridajte platformu Web a presnú HTTPS adresu portálu s /oauth2/callback. Rovnaká adresa platí pre portál, /admin aj /moderator; nevytvárajte /admin/oauth2/callback. Používa sa autorizačný kód s PKCE, nie implicitný tok.",
  "In CA certificates, give the CA a clear name and import its public file. Supported extensions are PEM, CRT, CER, P7B and P7C; the portal accepts at most two certificates. Verify issuer, expiry and fingerprint against your trusted source.":
    "V certifikátoch CA zadajte jasný názov a importujte verejný súbor PEM, CRT, CER, P7B či P7C. Portál prijíma najviac dva certifikáty. Overte vydavateľa, platnosť a odtlačok podľa dôveryhodného zdroja.",
  "In Certificates & secrets, create a client secret and capture its value once, not its ID. An operator sets the variables below in the server's private .env, configures the proxy cookie/Redis secrets and deploys the configuration including docker-compose.sso.yml. Do not paste these secrets into Git or help content.":
    "V Certificates & secrets vytvorte tajomstvo klienta a raz uchovajte jeho hodnotu, nie ID. Operátor nastaví nižšie uvedené premenné v súkromnom .env servera, tajomstvá cookie/Redis proxy a nasadí aj docker-compose.sso.yml. Tajomstvá nepatria do Git ani pomocníka.",
  "In Document spaces, click New space. Enter the French and English names below, then save. The space populates the portal document menu: no new code route is needed.":
    "V dokumentových priestoroch kliknite na Nový priestor. Zadajte francúzsky a anglický názov a uložte. Priestor vytvorí ponuku dokumentov bez novej trasy v kóde.",
  "In Document trash, identify the document by title and deletion date. Before restoring, check expected space, categories, permissions and retention policy.":
    "V koši identifikujte dokument názvom a dátumom odstránenia. Pred obnovou overte priestor, kategórie, práva a politiku uchovávania.",
  "In Documents, select Information technology and its Workstations subcategory, then enter file language, title and description. Upload the file and wait for the antivirus scan result before publishing.":
    "V dokumentoch vyberte informačné technológie a podkategóriu pracovných staníc, zadajte jazyk súboru, názov a popis. Nahrajte súbor a pred publikovaním počkajte na výsledok antivírusu.",
  "In Enterprise applications, require assignment and assign a pilot user first. In ISMS > SSO sign-in, run Entra and proxy diagnostics. Then test /oauth2/start?rd=/, /oauth2/start?rd=/admin and /oauth2/start?rd=/moderator using an identity authorized for each role.":
    "V Enterprise applications vyžadujte priradenie a najskôr pridajte pilotného používateľa. V ISMS > Prihlásenie SSO spustite diagnostiku Entra a proxy. Potom overte /oauth2/start?rd=/, /oauth2/start?rd=/admin a /oauth2/start?rd=/moderator účtom s príslušnou rolou.",
  "In Entra, configure the application and the redirect expected by the portal.":
    "V Entra nastavte aplikáciu a presmerovanie očakávané portálom.",
  "In Incident reports, prepare the year, available titles and summary. Save as draft first to check information before distribution.":
    "V správach o incidentoch pripravte rok, dostupné názvy a súhrn. Najskôr uložte koncept a overte údaje pred distribúciou.",
  "In Integrations, identify the signal to collect: metrics for Prometheus/Zabbix, logs for Syslog/Wazuh. Choose one responsible collector per signal and prepare private network access before enabling monitoring.":
    "V integráciách určte signál: metriky pre Prometheus/Zabbix, záznamy pre Syslog/Wazuh. Pre každý signál určte jedného zberača a pred aktiváciou pripravte súkromný sieťový prístup.",
  "In LDAP synchronization, configure the group base to include this OU, enable the connector and run synchronization. If the group is missing, check the filter, search base and bind account read permissions.":
    "V synchronizácii LDAP nastavte základ skupín tak, aby obsahoval danú OU, zapnite konektor a synchronizujte. Pri chýbajúcej skupine overte filter, základ a čítacie práva bind účtu.",
  "In LDAP synchronization, create the connector using the example fields below. The OU bases must actually exist in your directory. Enter the bind password in the protected field, never in an example or screenshot.":
    "V synchronizácii LDAP vytvorte konektor podľa príkladových polí. Základy OU musia v adresári skutočne existovať. Heslo bind účtu zadajte do chráneného poľa, nikdy do príkladu či snímky.",
  "In Moderators, select the AD user or group from search results and enter a justification. Check membership before granting the MODERATOR role.":
    "V moderátoroch vyberte používateľa alebo skupinu AD z vyhľadávania a zadajte odôvodnenie. Pred udelením roly MODERATOR overte členstvo.",
  "In Portal branding, enter a title of 3 to 60 characters. Choose a valid PNG, JPEG or WebP logo under 20 MiB; the interface resizes and optimizes it before saving.":
    "Vo vizuálnej identite zadajte názov s 3 až 60 znakmi. Vyberte platné logo PNG, JPEG alebo WebP do 20 MiB; rozhranie ho pred uložením zmenší a optimalizuje.",
  "In Simulate effective permissions, enter the test account identity or expected group and run Simulate. Check permissions on the relevant space.":
    "V simulácii práv zadajte identitu skúšobného účtu alebo skupinu a spustite simuláciu. Overte práva pre príslušný priestor.",
  "In Storage, click Add storage and select S3 compatible or SMB/CIFS. For S3, prepare an existing private bucket, its HTTPS endpoint and credentials limited to the read, write and delete operations required for this target.":
    "V úložisku kliknite na Pridať úložisko a zvoľte S3 kompatibilné alebo SMB/CIFS. Pre S3 pripravte existujúci súkromný bucket, HTTPS koncový bod a údaje obmedzené na potrebné čítanie, zápis a odstránenie.",
  "In User requests, open the request and check requester, resource, justification, status and date. For an access request, compare the need with the requested group or space and intended duration.":
    "V žiadostiach používateľov overte žiadateľa, prostriedok, odôvodnenie, stav a dátum. Pri prístupe porovnajte potrebu s požadovanou skupinou či priestorom a trvaním.",
  "In progress": "Prebieha",
  "In review": "V revízii",
  "In the Entra admin center, open App registrations > New registration. Create ISMS Portal SSO for accounts in your organization only. Record the Application (client) ID and Directory (tenant) ID.":
    "V centre Entra otvorte App registrations > New registration. Vytvorte ISMS Portal SSO iba pre účty svojej organizácie. Zaznamenajte Application (client) ID a Directory (tenant) ID.",
  Inactive: "Neaktívne",
  Incident: "Incident",
  "Incident reports": "Správy o incidentoch",
  "Incident reports are temporarily unavailable.":
    "Správy o incidentoch sú dočasne nedostupné.",
  "Incidents and CAPA: record reference, severity, owner, date, root cause and lessons, then track corrective actions. Exceptions: enter owner, justification, approver and expiry; check the decision and validity before treating an exception as accepted.":
    "Incidenty a CAPA: zaznamenajte referenciu, závažnosť, vlastníka, dátum, príčinu a poznatky a sledujte nápravné opatrenia. Výnimky: zadajte vlastníka, odôvodnenie, schvaľovateľa a platnosť; prijatie vyhodnoťte až po overení rozhodnutia.",
  "Incomplete refresh. The last available data is preserved. Try again.":
    "Neúplná aktualizácia. Posledné dostupné údaje zostali zachované. Skúste znova.",
  "Incorrect credentials or MFA code.":
    "Nesprávne prihlasovacie údaje alebo kód MFA.",
  "Incorrect information": "Nesprávne informácie",
  "Incorrect username or password.":
    "Nesprávne používateľské meno alebo heslo.",
  "Information Security Management System":
    "Systém riadenia informačnej bezpečnosti",
  Infrastructure: "Infraštruktúra",
  "Initial state": "Počiatočný stav",
  Integrations: "Integrácie",
  "Interface language": "Jazyk rozhrania",
  "Interval (minutes)": "Interval (minúty)",
  "Invalid alert policy.": "Neplatná politika upozornení.",
  "Invalid channel configuration.": "Neplatná konfigurácia kanála.",
  Investigating: "Vyšetruje sa",
  "Issue report": "Hlásenie problému",
  "Issue report deleted.": "Hlásenie problému bolo odstránené.",
  "Issue reports": "Hlásenia problémov",
  "Issue type": "Typ problému",
  Issuer: "Vydavateľ",
  "JSON value": "Hodnota JSON",
  Justification: "Odôvodnenie",
  "Justify approval": "Odôvodniť schválenie",
  "Keep internal comments separate from the response intended for the requester. Annual incident reports have their own menu and an audience that must be checked.":
    "Interné komentáre oddeľte od odpovede žiadateľovi. Ročné správy o incidentoch majú vlastnú ponuku a publikum, ktoré treba overiť.",
  "Keep internal notes separate from the message intended for the requester.":
    "Interné poznámky oddeľte od správy žiadateľovi.",
  "Keep metrics and secrets protected. Start with thresholds appropriate to observed activity and check received events to avoid repetitive alerts that do not lead to useful action.":
    "Chráňte metriky a tajomstvá. Použite prahy podľa skutočnej aktivity a overte prijaté udalosti, aby upozornenia neboli opakované a neužitočné.",
  Key: "Kľúč",
  "LDAP / LDAPS directory": "Adresár LDAP / LDAPS",
  "LDAP/LDAPS failures": "Zlyhania LDAP/LDAPS",
  "LDAP/LDAPS synchronization": "Synchronizácia LDAP/LDAPS",
  "LDAP: IP address or hostname.": "LDAP: IP adresa alebo názov hostiteľa.",
  "LDAPS: a fully qualified hostname matching the certificate is required.":
    "LDAPS: vyžaduje sa úplný názov hostiteľa zodpovedajúci certifikátu.",
  Language: "Jazyk",
  Languages: "Jazyky",
  "Last modification": "Posledná zmena",
  "Last refreshed": "Posledná aktualizácia",
  "Last sync": "Posledná synchronizácia",
  "Last synchronization": "Posledná synchronizácia",
  "Last test: ": "Posledný test: ",
  "Last updated": "Naposledy aktualizované",
  "Last updated on": "Aktualizované dňa",
  "Last use": "Posledné použitie",
  "Leave blank to keep the current secret":
    "Ponechajte prázdne na zachovanie aktuálneho tajomstva",
  "Legal hold": "Právne pozastavenie",
  "Lessons learned": "Získané poznatky",
  "Lessons learned and improvement actions": "Poznatky a zlepšovacie opatrenia",
  "Lifetime access: examine permanent rules and their justification. Controls and SoA: enter framework, reference, applicability, implementation status, owner, justification and evidence document; a document link alone does not prove control implementation.":
    "Trvalý prístup: overte trvalé pravidlá a odôvodnenie. Opatrenia a SoA: zadajte rámec, referenciu, uplatniteľnosť, stav zavedenia, vlastníka, odôvodnenie a dôkazový dokument. Odkaz na dokument sám nedokazuje zavedenie opatrenia.",
  "Lifetime means permanent: no expiry date or automatic recertification deadline. Manual confirmation remains audited.":
    "Trvalý prístup nemá dátum vypršania ani automatickej recertifikácie. Ručné potvrdenie sa zaznamenáva v audite.",
  "Lifetime — no expiry": "Trvalý prístup — bez vypršania",
  "Link copied": "Odkaz bol skopírovaný",
  "Linked administrator account": "Prepojený účet správcu",
  List: "Zoznam",
  "List view": "Zobrazenie zoznamu",
  "Live ISMS platform status.": "Aktuálny stav platformy ISMS.",
  "Loading administration…": "Načítava sa administrácia…",
  "Loading data…": "Načítavajú sa údaje…",
  "Loading moderator workspace…": "Načítava sa priestor moderátora…",
  "Loading requests…": "Načítavajú sa žiadosti…",
  "Loading…": "Načítava sa…",
  "Local account": "Miestny účet",
  "Local accounts": "Miestne účty",
  "Local administrator": "Miestny správca",
  "Local entry": "Miestna položka",
  "Local readiness failed": "Miestna pripravenosť zlyhala",
  "Local readiness verified": "Miestna pripravenosť overená",
  Location: "Umiestnenie",
  "Logo and labels do not change document file language.":
    "Logo a označenia nemenia jazyk súborov dokumentov.",
  "Logo resized and optimized.": "Logo bolo zmenšené a optimalizované.",
  "Lost device": "Stratené zariadenie",
  Low: "Nízke",
  "MFA authentication": "Autentifikácia MFA",
  "MFA code": "Kód MFA",
  "MFA enabled.": "MFA je zapnuté.",
  "MFA managed by identity provider": "MFA spravuje poskytovateľ identity",
  "Mail provider acceptance does not guarantee inbox delivery. Check the provider delivery logs.":
    "Prijatie poskytovateľom pošty nezaručuje doručenie do schránky. Overte záznamy doručenia poskytovateľa.",
  "Main navigation": "Hlavná navigácia",
  Manage: "Spravovať",
  "Manage access": "Spravovať prístup",
  "Manage documents": "Spravovať dokumenty",
  "Managed documents": "Spravované dokumenty",
  "Managed in Entra ID": "Spravované v Entra ID",
  "Manual entry": "Ručné zadanie",
  "Manual name or identifier": "Ručne zadané meno alebo identifikátor",
  "Mapped groups": "Priradené skupiny",
  "Mapped sections": "Priradené sekcie",
  "Mapped spaces": "Priradené priestory",
  "Mark all as seen": "Označiť všetko ako zobrazené",
  "Mark as processed": "Označiť ako spracované",
  "Mark as read": "Označiť ako prečítané",
  "Mark integration as enabled": "Označiť integráciu ako zapnutú",
  "Mark integration as enabled records a state: it does not install an agent or a Zabbix/Wazuh server. A successful local test does not prove remote ingestion. Do not open ports or Docker networks to unauthorized collectors.":
    "Označenie integrácie ako zapnutej iba zaznamená stav, neinštaluje agenta ani server Zabbix/Wazuh. Úspešný miestny test nedokazuje vzdialený príjem. Neotvárajte porty ani siete Docker neoprávneným zberačom.",
  "Matrix saved.": "Matica bola uložená.",
  "Maximum 200 files per batch.": "Najviac 200 súborov v dávke.",
  "Maximum audit failure rate (%)": "Maximálna miera zlyhaní auditu (%)",
  "Maximum denials per minute": "Maximum zamietnutí za minútu",
  Medium: "Stredné",
  Members: "Členovia",
  Menu: "Ponuka",
  "Metadata language": "Jazyk metadát",
  "Metadata saved.": "Metadáta boli uložené.",
  "Metadata, languages and versions": "Metadáta, jazyky a verzie",
  "Metrics, security events and notifications serve different purposes. Choose the appropriate flow for Zabbix, Wazuh or your monitoring tool.":
    "Metriky, bezpečnostné udalosti a upozornenia majú rôzne účely. Vyberte vhodný tok pre Zabbix, Wazuh alebo svoj nástroj.",
  "Microsoft Graph: delivery and permissions":
    "Microsoft Graph: doručovanie a oprávnenia",
  "Microsoft SSO sign-in": "Prihlásenie Microsoft SSO",
  "Microsoft: LDAPS requirements": "Microsoft: požiadavky LDAPS",
  "Microsoft: registering an Entra application":
    "Microsoft: registrácia aplikácie Entra",
  "Moderator accounts": "Účty moderátorov",
  "Moderator added.": "Moderátor bol pridaný.",
  "Moderator group added.": "Skupina moderátorov bola pridaná.",
  "Moderator group permissions updated.":
    "Oprávnenia skupiny moderátorov boli aktualizované.",
  "Moderator group removed.": "Skupina moderátorov bola odstránená.",
  "Moderator permissions updated.": "Oprávnenia moderátora boli aktualizované.",
  "Moderator removed.": "Moderátor bol odstránený.",
  "Moderator workspace": "Priestor moderátora",
  Moderators: "Moderátori",
  "Moderators can manage, publish, version, archive and delete documents. They cannot access administrative configuration.":
    "Moderátori môžu spravovať, publikovať, verziovať, archivovať a odstraňovať dokumenty. Nemajú prístup k administratívnym nastaveniam.",
  "Monitor availability, capacity and application errors.":
    "Sledujte dostupnosť, kapacitu a chyby aplikácie.",
  Monitoring: "Sledovanie prevádzky",
  "Monitoring integrations": "Integrácie sledovania",
  Month: "Mesiac",
  "Most recent": "Najnovšie",
  "Most viewed": "Najviac zobrazované",
  "Most viewed documents": "Najviac zobrazované dokumenty",
  "Mounted share under /data/smb": "Pripojené zdieľanie v /data/smb",
  "My document permissions": "Moje práva pre dokumenty",
  "My favorites": "Moje obľúbené",
  "My issue reports": "Moje hlásenia problémov",
  "My profile": "Môj profil",
  "My reading list": "Môj zoznam na čítanie",
  "My workspace": "Môj pracovný priestor",
  Name: "Názov",
  "Name or email": "Meno alebo e-mail",
  "Name, identifier, or source": "Meno, identifikátor alebo zdroj",
  "Name, username or email": "Meno, používateľské meno alebo e-mail",
  "Needs attention": "Vyžaduje pozornosť",
  "Nested groups": "Vnorené skupiny",
  Never: "Nikdy",
  "New access key ID (optional)": "Nové ID prístupového kľúča (voliteľné)",
  "New annual report": "Nová ročná správa",
  "New batch": "Nová dávka",
  "New category": "Nová kategória",
  "New connector": "Nový konektor",
  "New expiry": "Nová platnosť",
  "New password (14 characters minimum)": "Nové heslo (aspoň 14 znakov)",
  "New rule": "Nové pravidlo",
  "New secret access key (optional)": "Nový tajný prístupový kľúč (voliteľný)",
  "New space": "Nový priestor",
  "New storage": "Nové úložisko",
  "New version": "Nová verzia",
  "New version replaces document content: select the existing document, upload the new file and describe the changes. Do not create a separate document for a straightforward update of the same content.":
    "Nová verzia nahrádza obsah dokumentu: vyberte existujúci dokument, nahrajte nový súbor a opíšte zmeny. Pre obyčajnú aktualizáciu rovnakého obsahu nevytvárajte samostatný dokument.",
  "New version uploaded and scanned.":
    "Nová verzia bola nahraná a skontrolovaná.",
  Next: "Ďalej",
  "Next create Postes de travail / Workstations. Select the same space and Procedures as the parent category: this is the subcategory. Upload a document into this category from Documents.":
    "Potom vytvorte Postes de travail / Workstations. Zvoľte rovnaký priestor a Procedures ako nadradenú kategóriu: vznikne podkategória. Z ponuky Dokumenty do nej nahrajte dokument.",
  "Next document": "Ďalší dokument",
  "No AD group found.": "Nenašla sa skupina AD.",
  "No AD user found.": "Nenašiel sa používateľ AD.",
  "No access to Microsoft Graph data": "Bez prístupu k údajom Microsoft Graph",
  "No activity.": "Žiadna aktivita.",
  "No annual report.": "Žiadna ročná správa.",
  "No approved review": "Žiadna schválená revízia",
  "No authorized document matches your search.":
    "Vyhľadávaniu nezodpovedá žiadny povolený dokument.",
  "No category": "Bez kategórie",
  "No certificate.": "Žiadny certifikát.",
  "No change.": "Bez zmeny.",
  "No comment was provided.": "Nebol zadaný komentár.",
  "No connector.": "Žiadny konektor.",
  "No deadline": "Bez termínu",
  "No deleted documents.": "Žiadne odstránené dokumenty.",
  "No document issue report.": "Žiadne hlásenie problému s dokumentom.",
  "No document management right is assigned.":
    "Nie sú priradené práva na správu dokumentov.",
  "No dormant account.": "Žiadny neaktívny účet.",
  "No expiry": "Bez vypršania",
  "No file is available in this language.":
    "V tomto jazyku nie je dostupný súbor.",
  "No justification": "Bez odôvodnenia",
  "No managed document on this page.":
    "Na tejto stránke nie sú spravované dokumenty.",
  "No matching administrator.": "Žiadny zodpovedajúci správca.",
  "No matching menu": "Žiadna zodpovedajúca ponuka",
  "No matching requests.": "Žiadne zodpovedajúce žiadosti.",
  "No moderator configured.": "Nie je nastavený moderátor.",
  "No notification.": "Žiadne upozornenie.",
  "No optional storage configured.": "Nie je nastavené voliteľné úložisko.",
  "No owner": "Bez vlastníka",
  "No pending items.": "Žiadne čakajúce položky.",
  "No published report": "Žiadna publikovaná správa",
  "No recent email deliveries.": "Žiadne nedávne doručenia e-mailov.",
  "No request": "Bez žiadosti",
  "No request to process.": "Žiadna žiadosť na spracovanie.",
  "No request.": "Žiadna žiadosť.",
  "No results": "Žiadne výsledky",
  "No reviews in this view.": "V tomto zobrazení nie sú revízie.",
  "No saved search.": "Žiadne uložené vyhľadávanie.",
  "No topics match this search.": "Vyhľadávaniu nezodpovedajú témy.",
  None: "Žiadne",
  "None (LDAP only)": "Žiadne — iba LDAP",
  "None — root category": "Žiadna — koreňová kategória",
  "Not all settings belong on this screen. Do not enable multiple channels or collectors to fix a delayed counter; identify the cause first.":
    "Nie všetky nastavenia patria sem. Nezapínajte viac kanálov či zberačov kvôli oneskorenému počítadlu; najskôr určte príčinu.",
  "Not applicable": "Neuplatňuje sa",
  "Not implemented": "Nezavedené",
  "Not provided": "Nezadané",
  "Not provided by the SSO provider": "Poskytovateľ SSO neposkytol",
  "Not sent": "Neodoslané",
  "Not tested": "Netestované",
  Notifications: "Upozornenia",
  Observability: "Sledovanie prevádzky",
  "Occurred at": "Čas udalosti",
  "On regression, restore the previous value through the same authorized mechanism and verify the result. Docker/.env variables remain configured server-side: a key on this screen does not automatically replace them.":
    "Pri regresii obnovte predchádzajúcu hodnotu rovnakým oprávneným postupom a overte výsledok. Premenné Docker/.env sa nastavujú na serveri; kľúč na tejto stránke ich automaticky nenahrádza.",
  "Only groups searched for and added here are retained and refreshed during synchronization.":
    "Pri synchronizácii sa uchovávajú a aktualizujú iba skupiny vyhľadané a pridané tu.",
  "Only identifies the language of the file.": "Určuje iba jazyk súboru.",
  "Only the primary administrator can grant or revoke these rights. An AD user or group member receives full administrator rights only after successful authentication.":
    "Práva môže udeľovať alebo odoberať iba hlavný správca. Používateľ či člen skupiny AD získa plné práva až po úspešnom prihlásení.",
  Open: "Otvoriť",
  "Open an incident": "Otvoriť incident",
  "Open approval": "Otvoriť schválenie",
  "Open attached evidence": "Otvoriť priložený dôkaz",
  "Open document": "Otvoriť dokument",
  "Open exceptions": "Otvoriť výnimky",
  "Open in a new tab": "Otvoriť na novej karte",
  "Open issue processing": "Otvoriť spracovanie problému",
  "Open items requiring action in their menu.":
    "Otvorte položky vyžadujúce akciu v ich ponuke.",
  "Open menu": "Otvoriť ponuku",
  "Open my favorites": "Otvoriť moje obľúbené",
  "Open navigation": "Otvoriť navigáciu",
  "Open review": "Otvoriť revíziu",
  "Open section": "Otvoriť sekciu",
  "Open the document and check language, version, classification and permissions. For a batch, review every failure.":
    "Otvorte dokument a overte jazyk, verziu, zaradenie a práva. V dávke preskúmajte každé zlyhanie.",
  "Open the request and check identity, document and reason.":
    "Otvorte žiadosť a overte identitu, dokument a dôvod.",
  Operation: "Operácia",
  "Operation failed": "Operácia zlyhala",
  Operations: "Operácie",
  "Operations and SIEM": "Prevádzka a SIEM",
  "Optimizing…": "Optimalizuje sa…",
  "Optional expiry": "Voliteľná platnosť do",
  "Optional expiry (empty = permanent)":
    "Voliteľná platnosť do (prázdne = trvalá)",
  "Optional integration disabled.": "Voliteľná integrácia bola vypnutá.",
  "Optional integration enabled.": "Voliteľná integrácia bola zapnutá.",
  "Optional start": "Voliteľný začiatok",
  "Optional start (empty = immediate)": "Voliteľný začiatok (prázdne = ihneď)",
  "Optional storage is unavailable.": "Voliteľné úložisko nie je dostupné.",
  "Optional supporting evidence": "Voliteľný podporný dôkaz",
  "Organize documents by space, then by category.":
    "Usporiadajte dokumenty podľa priestorov a kategórií.",
  "Organize your work": "Usporiadajte si prácu",
  Other: "Iné",
  "Other issue": "Iný problém",
  "Outdated document": "Neaktuálny dokument",
  "Overall resolution": "Celkové vyriešenie",
  Overdue: "Po termíne",
  "Overdue reviews": "Revízie po termíne",
  Overview: "Prehľad",
  "Overview and roles": "Prehľad a roly",
  Owner: "Vlastník",
  "PDF viewer controls": "Ovládanie prehliadača PDF",
  "PDF, DOCX, XLSX files · up to 200 · 50 MB per file":
    "Súbory PDF, DOCX, XLSX · najviac 200 · 50 MB na súbor",
  "PDF, PNG, JPEG or TXT, 10 MB maximum. Antivirus scanning is mandatory.":
    "PDF, PNG, JPEG alebo TXT, najviac 10 MB. Antivírusová kontrola je povinná.",
  "PDF, Word and Excel open read-only. Download and management actions remain independent according to your permissions.":
    "PDF, Word a Excel sú iba na čítanie. Sťahovanie a správa sú samostatné podľa vašich práv.",
  "PNG or JPEG, 2 MB maximum.": "PNG alebo JPEG, najviac 2 MB.",
  Page: "Stránka",
  "Page center": "Stred stránky",
  "Page footer": "Päta stránky",
  "Page header": "Hlavička stránky",
  "Parent category (optional)": "Nadradená kategória (voliteľná)",
  Partial: "Čiastočné",
  "Partially implemented": "Čiastočne zavedené",
  Password: "Heslo",
  Pending: "Čakajúce",
  "Pending drafts": "Čakajúce koncepty",
  Period: "Obdobie",
  "Permanent access confirmed": "Trvalý prístup potvrdený",
  "Permanent deletion cannot be reversed from trash. Deletion should remove the document from active review tracking without erasing required audit records; also check that no active reminder still targets it.":
    "Trvalé odstránenie nemožno vrátiť z koša. Dokument má zmiznúť z aktívnych revízií bez zmazania požadovaného auditu; overte aj zastavenie aktívnych pripomienok.",
  "Permanently delete all user requests, issue reports and their notifications?":
    "Trvalo odstrániť všetky žiadosti používateľov, hlásenia problémov a ich upozornenia?",
  "Permanently delete the empty space {0}? This action cannot be undone.":
    "Trvalo odstrániť prázdny priestor {0}? Túto akciu nemožno vrátiť späť.",
  "Permanently delete this document and all its files?":
    "Trvalo odstrániť tento dokument a všetky jeho súbory?",
  "Permanently delete this document and its files?":
    "Trvalo odstrániť tento dokument a jeho súbory?",
  "Permanently delete this empty space":
    "Trvalo odstrániť tento prázdny priestor",
  "Permanently delete this issue report?":
    "Trvalo odstrániť toto hlásenie problému?",
  "Permissions and groups refreshed.": "Práva a skupiny boli aktualizované.",
  "Permissions can come from several groups. An administrator retains privileges: that account is not a valid test of a user restriction. Simulation does not replace an actual sign-in test.":
    "Práva môžu pochádzať z viacerých skupín. Správca si práva zachováva, preto nie je vhodným testom používateľského obmedzenia. Simulácia nenahrádza skutočné prihlásenie.",
  "Personal workspace sections": "Sekcie osobného pracovného priestoru",
  Pilot: "Pilot",
  "Pin documents in My favorites. A favorite that is no longer authorized is automatically hidden.":
    "Pripnite dokumenty do obľúbených. Dokument bez oprávnenia sa automaticky skryje.",
  Planned: "Naplánované",
  Policies: "Politiky",
  "Policy breach": "Porušenie politiky",
  "Portal address detected automatically": "Adresa portálu zistená automaticky",
  "Portal logo": "Logo portálu",
  "Portal preview": "Náhľad portálu",
  "Portal title": "Názov portálu",
  "Portal visual identity": "Vizuálna identita portálu",
  "Prefix (optional)": "Predpona (voliteľná)",
  "Prepare a dedicated service account with only the required read access to users and groups. From the ISMS server network, verify DNS resolution and TCP/636 access to the controller, then import its CA in CA certificates.":
    "Pripravte samostatný služobný účet iba s potrebným čítaním používateľov a skupín. Zo siete servera ISMS overte DNS a TCP/636 kontroléra a importujte CA do certifikátov CA.",
  "Preparing preview…": "Pripravuje sa náhľad…",
  Preview: "Náhľad",
  "Preview changes": "Náhľad zmien",
  "Preview impact": "Náhľad vplyvu",
  "Preview limited to the first file data.":
    "Náhľad je obmedzený na prvé údaje súboru.",
  Previous: "Predchádzajúce",
  "Previous document": "Predchádzajúci dokument",
  "Previously saved secrets remain masked. A test sends a real message through the selected channel.":
    "Uložené tajomstvá zostávajú skryté. Test odošle skutočnú správu vybraným kanálom.",
  Primary: "Hlavné",
  "Primary controller": "Hlavný kontrolér",
  "Primary storage": "Hlavné úložisko",
  "Primary storage (default)": "Hlavné úložisko (predvolené)",
  "Private view": "Súkromné zobrazenie",
  "Private view saved.": "Súkromné zobrazenie bolo uložené.",
  "Privilege justification": "Odôvodnenie oprávnení",
  Procedures: "Postupy",
  Process: "Spracovať",
  "Process access requests and reports without leaving this page.":
    "Spracujte žiadosti o prístup a hlásenia bez opustenia stránky.",
  "Process batch": "Spracovať dávku",
  "Process incident": "Spracovať incident",
  Processing: "Spracovanie",
  "Processing…": "Spracúva sa…",
  "Profile photo": "Profilová fotografia",
  "Profile saved.": "Profil bol uložený.",
  "Prometheus metrics are available on the private API network.":
    "Metriky Prometheus sú dostupné v súkromnej sieti API.",
  "Protected spaces": "Chránené priestory",
  Protocol: "Protokol",
  Publication: "Publikácia",
  Publish: "Publikovať",
  "Publish after scanning": "Publikovať po kontrole",
  "Publish after validation, then test viewing and any download using a member and a non-member with no other authorization. For root causes and corrective actions, also use Incidents and CAPA in ISMS governance.":
    "Publikujte po overení a skúste prezeranie a povolené sťahovanie členom aj nečlenom bez iných práv. Pre príčiny a nápravné opatrenia použite aj incidenty a CAPA v riadení ISMS.",
  Published: "Publikované",
  "Published documents": "Publikované dokumenty",
  "Published version": "Publikovaná verzia",
  "Published years": "Publikované roky",
  Publishing: "Publikuje sa",
  "Purge AD data": "Vymazať údaje AD",
  "Purge all synchronized groups and their access rules? This action does not modify Active Directory.":
    "Odstrániť všetky synchronizované skupiny a ich pravidlá prístupu? Táto akcia nemení Active Directory.",
  "Purge complete: {0} group(s) and {1} rule(s) deleted.":
    "Čistenie dokončené: odstránené skupiny: {0}, pravidlá: {1}.",
  Quarantined: "V karanténe",
  "Quarantined documents": "Dokumenty v karanténe",
  "Quickly find the documents relevant to you.":
    "Rýchlo nájdite dokumenty, ktoré potrebujete.",
  REJECTED: "ZAMIETNUTÉ",
  REVIEW_DUE: "TERMÍN REVÍZIE",
  Reachable: "Dostupné",
  "Read and download": "Čítať a sťahovať",
  "Read-only": "Iba na čítanie",
  "Read-only view": "Zobrazenie iba na čítanie",
  Reason: "Dôvod",
  "Reason for this administrator access": "Dôvod tohto prístupu správcu",
  "Received groups": "Prijaté skupiny",
  "Received on": "Prijaté dňa",
  Recent: "Nedávne",
  "Recently published documents": "Nedávno publikované dokumenty",
  "Recently viewed": "Nedávno zobrazené",
  "Recertification required": "Vyžaduje sa recertifikácia",
  Recertify: "Opätovne overiť",
  "Recertify in 1 year": "Opätovne overiť o rok",
  Recipient: "Príjemca",
  "Recipients (comma-separated)": "Príjemcovia oddelení čiarkou",
  "Recommended architecture: Prometheus or Zabbix collects private metrics; rsyslog normalizes logs; Wazuh correlates them. Avoid collecting the same signal with multiple agents.":
    "Odporúčaná architektúra: Prometheus alebo Zabbix zbiera súkromné metriky, rsyslog normalizuje záznamy a Wazuh ich koreluje. Nezbierajte rovnaký signál viacerými agentmi.",
  "Record the justified decision and permitted evidence, then check the next due date.":
    "Zaznamenajte odôvodnené rozhodnutie a povolené dôkazy, potom overte ďalší termín.",
  "Record the time, action and affected section, then send these details to your administrator without including a password.":
    "Zaznamenajte čas, akciu a dotknutú sekciu a pošlite ich správcovi bez hesla.",
  "Redirect URL": "URL presmerovania",
  "Reduce motion": "Obmedziť animácie",
  Reference: "Referencia",
  Refresh: "Obnoviť",
  "Refresh Service health and identify the failing dependency: database, Redis, antivirus, storage or application service. Record the time and readiness result before intervening.":
    "Obnovte stav služieb a určte zlyhávajúcu závislosť: databázu, Redis, antivírus, úložisko či aplikáciu. Pred zásahom zaznamenajte čas a pripravenosť.",
  "Refresh data": "Obnoviť údaje",
  "Refresh email history": "Obnoviť históriu e-mailov",
  "Refresh my access": "Obnoviť môj prístup",
  "Refresh operational signals, work items and email history. Search the resource and issue time instead of immediately changing a channel.":
    "Obnovte prevádzkové signály, úlohy a históriu e-mailov. Vyhľadajte prostriedok a čas problému pred zmenou kanála.",
  "Refresh service status.": "Obnovte stav služieb.",
  "Refresh signals, the work queue and email history.":
    "Obnovte signály, front úloh a históriu e-mailov.",
  "Refresh the dashboard and record the measurement time. Compare documents, requests and reviews with their lists: a counter describes a state, not proof of correct operation.":
    "Obnovte prehľad a zaznamenajte čas merania. Porovnajte dokumenty, žiadosti a revízie so zoznamami: počítadlo opisuje stav, nie dôkaz funkčnosti.",
  "Refresh the indicators.": "Obnovte indikátory.",
  Refreshing: "Obnovuje sa",
  "Refreshing in background…": "Obnovuje sa na pozadí…",
  "Refreshing…": "Obnovuje sa…",
  Region: "Oblasť",
  Reject: "Zamietnuť",
  "Reject this request?": "Zamietnuť túto žiadosť?",
  Rejected: "Zamietnuté",
  "Remember this device for 14 days": "Zapamätať zariadenie na 14 dní",
  Remove: "Odobrať",
  "Remove administrator rights from this AD group?":
    "Odobrať práva správcu tejto skupine AD?",
  "Remove documents, categories and access rules first.":
    "Najskôr odstráňte dokumenty, kategórie a pravidlá prístupu.",
  "Remove from favorites": "Odobrať z obľúbených",
  "Remove logo": "Odstrániť logo",
  "Report a security event": "Nahlásiť bezpečnostnú udalosť",
  "Report access": "Prístup k správam",
  "Report an issue": "Nahlásiť problém",
  "Report recorded: {0}": "Hlásenie zaznamenané: {0}",
  "Report sent to the ISMS team.": "Hlásenie bolo odoslané tímu ISMS.",
  "Reports will appear here after an administrator publishes them.":
    "Správy sa zobrazia po publikovaní správcom.",
  "Request additional access": "Požiadať o ďalší prístup",
  "Request destruction": "Požiadať o zničenie",
  "Request pagination": "Stránkovanie žiadostí",
  "Request rejected": "Žiadosť zamietnutá",
  "Request sent.": "Žiadosť bola odoslaná.",
  "Request updated.": "Žiadosť bola aktualizovaná.",
  "Requested by": "Žiadateľ",
  "Requested permissions": "Požadované oprávnenia",
  Requests: "Žiadosti",
  "Requests and reports": "Žiadosti a hlásenia",
  "Requests and reports to process": "Žiadosti a hlásenia na spracovanie",
  "Requests, reports, and governance events automatically use SMTP. If delivery fails or SMTP is not configured, ISMS tries Teams, then Slack, then the generic webhook.":
    "Žiadosti, hlásenia a udalosti riadenia automaticky používajú SMTP. Pri zlyhaní doručenia alebo chýbajúcom SMTP skúsi ISMS Teams, potom Slack a všeobecný webhook.",
  Reset: "Obnoviť predvolené",
  Resolution: "Vyriešenie",
  "Resolution comment": "Komentár k riešeniu",
  "Resolution rate": "Miera vyriešenia",
  "Resolution response": "Odpoveď k riešeniu",
  "Resolve the cause and check the relevant jobs or deliveries.":
    "Odstráňte príčinu a overte súvisiace úlohy alebo doručenia.",
  "Resolve with comment": "Vyriešiť s komentárom",
  Resolved: "Vyriešené",
  "Resolved incidents": "Vyriešené incidenty",
  Resource: "Prostriedok",
  Restore: "Obnoviť",
  "Restore viewer": "Obnoviť prehliadač",
  "Restricted access to portal administration.":
    "Obmedzený prístup k administrácii portálu.",
  Result: "Výsledok",
  "Result pages": "Stránky výsledkov",
  "Retain functioning fallback access and do not remove the last administrator.":
    "Zachovajte funkčný záložný prístup a neodstraňujte posledného správcu.",
  "Retain records according to your internal policy.":
    "Uchovávajte záznamy podľa internej politiky.",
  "Retain the previous value before making a change. Never include secrets in screenshots or shared exports.":
    "Pred zmenou uchovajte predchádzajúcu hodnotu. Do snímok a zdieľaných exportov nikdy nezahŕňajte tajomstvá.",
  "Retain the previous value in a protected location. JSON value requires strict JSON: double quotes, true/false booleans, no comments or trailing commas. The example below shows syntax only, not configuration to apply to any key.":
    "Predchádzajúcu hodnotu uchovajte na chránenom mieste. JSON vyžaduje dvojité úvodzovky, true/false, bez komentárov a koncových čiarok. Príklad nižšie ukazuje iba syntax, nie nastavenie ľubovoľného kľúča.",
  "Retain the previous value; validate the offered value and format.":
    "Uchovajte predchádzajúcu hodnotu; overte povolenú hodnotu a formát.",
  "Retain until": "Uchovať do",
  "Retention policy": "Politika uchovávania",
  "Retention: select document, retention date and reason. Legal hold protects regulatory or litigation retention; check this constraint before deletion. Identity health: examine reported identities and groups before removing legitimate access.":
    "Uchovávanie: zvoľte dokument, dátum uchovania a dôvod. Právne pozastavenie chráni regulačné či súdne uchovávanie; overte ho pred odstránením. Stav identít: pred odobratím legitímneho prístupu overte hlásené identity a skupiny.",
  "Retest the LDAPS connection.": "Znova overte pripojenie LDAPS.",
  "Retest the user operation after recovery.":
    "Po obnove znova overte používateľskú operáciu.",
  Retries: "Opakované pokusy",
  Retry: "Skúsiť znova",
  "Retry failed. Refresh the history before trying again.":
    "Opakovanie zlyhalo. Pred ďalším pokusom obnovte históriu.",
  "Retry summary": "Znova odoslať súhrn",
  "Retrying can create a duplicate if the first message was accepted. Email history is not the complete audit log and does not replace Microsoft 365 or SMTP delivery logs.":
    "Opakovanie môže vytvoriť duplikát, ak bola prvá správa prijatá. História e-mailov nie je úplný audit ani náhrada záznamov Microsoft 365 či SMTP.",
  "Review due": "Termín revízie",
  "Review management queue": "Front správy revízií",
  "Review the decision evidence, any supporting attachments and the next due date before closing follow-up. Other views cover controls and SoA, retention, exceptions, identity health, incidents, CAPA and indicators.":
    "Pred ukončením sledovania overte dôkaz rozhodnutia, prílohy a ďalší termín. Iné zobrazenia pokrývajú opatrenia a SoA, uchovávanie, výnimky, identity, incidenty, CAPA a indikátory.",
  "Review the document and record your decision.":
    "Preskúmajte dokument a zaznamenajte rozhodnutie.",
  Reviewer: "Revízor",
  "Reviews and ISMS governance": "Revízie a riadenie ISMS",
  "Reviews, permanent access, compliance, retention, identity and incident handling.":
    "Revízie, trvalý prístup, súlad, uchovávanie, identita a spracovanie incidentov.",
  "Reviews: after publishing, check that the document appears in the queue. For a manual review, select document, owner, reviewer, approver and due date. AD selections must match real identities; selecting a participant does not grant a management role.":
    "Revízie: po publikovaní overte dokument vo fronte. Pri ručnej revízii zvoľte dokument, vlastníka, revízora, schvaľovateľa a termín. Výber AD musí zodpovedať skutočnej identite; účastník nezískava správcovskú rolu.",
  Revoke: "Odvolať",
  "Root cause": "Hlavná príčina",
  "Rule editor": "Editor pravidiel",
  "Rule pagination": "Stránkovanie pravidiel",
  "Rule saved and applied immediately.":
    "Pravidlo bolo uložené a okamžite použité.",
  "S3 endpoint (HTTPS)": "Koncový bod S3 (HTTPS)",
  "SENSITIVE DOCUMENT": "CITLIVÝ DOKUMENT",
  "SMTP password": "Heslo SMTP",
  "SMTP port": "Port SMTP",
  "SMTP server": "Server SMTP",
  "SMTP username": "Používateľské meno SMTP",
  "SSO connected": "SSO pripojené",
  "SSO or your directory session detects your groups. Refresh access after an Active Directory change.":
    "SSO alebo relácia adresára zisťuje vaše skupiny. Po zmene v Active Directory obnovte prístup.",
  "SSO proxy": "Proxy SSO",
  "SSO sign-in": "Prihlásenie SSO",
  "Safe SSO diagnostics": "Bezpečná diagnostika SSO",
  "Safe attachment (optional)": "Bezpečná príloha (voliteľná)",
  "Safe bulk operation": "Bezpečná hromadná operácia",
  Save: "Uložiť",
  "Save and check both languages.": "Uložte a overte oba jazyky.",
  "Save and monitor the first events.": "Uložte a sledujte prvé udalosti.",
  "Save and run Test connection: the test writes, reads and deletes a test object. Use the target only after success. Then upload a test file to that target and check preview and authorized download.":
    "Uložte a spustite test spojenia: zapisuje, číta a odstraňuje skúšobný objekt. Cieľ použite až po úspechu. Nahrajte skúšobný súbor a overte náhľad a oprávnené sťahovanie.",
  "Save and send a Slack alert": "Uložiť a odoslať upozornenie Slack",
  "Save and send a Teams alert": "Uložiť a odoslať upozornenie Teams",
  "Save and send a test email": "Uložiť a odoslať skúšobný e-mail",
  "Save and test webhook": "Uložiť a overiť webhook",
  "Save and test with an account belonging to the group.":
    "Uložte a overte účtom člena skupiny.",
  "Save changes": "Uložiť zmeny",
  "Save channels": "Uložiť kanály",
  "Save in bulk": "Uložiť hromadne",
  "Save policy": "Uložiť politiku",
  "Save report": "Uložiť správu",
  "Save search": "Uložiť vyhľadávanie",
  "Save view": "Uložiť zobrazenie",
  "Save, test the connector and run synchronization. Check the last successful sync date and the expected group's presence. Finally sign in through AD using the test account and verify its documents and rules.":
    "Uložte, overte konektor a spustite synchronizáciu. Overte dátum úspechu a požadovanú skupinu. Nakoniec sa prihláste skúšobným účtom AD a overte dokumenty aj pravidlá.",
  "Save, then test with an authorized destination.":
    "Uložte a overte oprávneným cieľom.",
  "Save, then verify behavior; restore the previous value if a regression occurs.":
    "Uložte a overte správanie; pri regresii obnovte predchádzajúcu hodnotu.",
  "Save, then verify visibility for that audience.":
    "Uložte a overte viditeľnosť pre dané publikum.",
  "Saved searches": "Uložené vyhľadávania",
  "Saved successfully.": "Úspešne uložené.",
  "Saving…": "Ukladá sa…",
  Scanning: "Kontroluje sa",
  "Schedule a review": "Naplánovať revíziu",
  "Schedule the next review in one year": "Naplánovať ďalšiu revíziu o rok",
  Search: "Vyhľadať",
  "Search AD (e.g. Skill) or enter a DN":
    "Vyhľadajte AD (napr. Skill) alebo zadajte DN",
  "Search Active Directory": "Vyhľadať v Active Directory",
  "Search covers name, DN and description; the filter distinguishes active and inactive groups. Deleting a group can remove associated rules: read the confirmation and check affected spaces before proceeding.":
    "Vyhľadávanie pokrýva názov, DN a popis; filter oddeľuje aktívne a neaktívne skupiny. Odstránenie skupiny môže odstrániť pravidlá: prečítajte potvrdenie a overte dotknuté priestory.",
  "Search directory": "Vyhľadať v adresári",
  "Search documents": "Vyhľadať dokumenty",
  "Search events or resources": "Vyhľadať udalosti alebo prostriedky",
  "Search for a policy, procedure or guide…":
    "Vyhľadajte politiku, postup alebo príručku…",
  "Search for an AD group": "Vyhľadať skupinu AD",
  "Search for an Active Directory user":
    "Vyhľadať používateľa Active Directory",
  "Search for or enter the AD group DN":
    "Vyhľadajte alebo zadajte DN skupiny AD",
  "Search for the group or enter its exact DN.":
    "Vyhľadajte skupinu alebo zadajte presné DN.",
  "Search help": "Vyhľadať v pomocníkovi",
  "Search name": "Názov vyhľadávania",
  "Search or select an AD group…": "Vyhľadajte alebo vyberte skupinu AD…",
  "Search results": "Výsledky vyhľadávania",
  "Search the directory and select a group to import it, or enter its DN reference. Only groups added to the portal are tracked. Check the source, member count, state and latest synchronization.":
    "Vyhľadajte adresár a vyberte skupinu na import alebo zadajte DN. Sledujú sa iba skupiny pridané do portálu. Overte zdroj, počet členov, stav a poslednú synchronizáciu.",
  "Search this section…": "Vyhľadať v tejto sekcii…",
  "Search, open or download only documents authorized by your Active Directory groups.":
    "Vyhľadávajte, otvárajte a sťahujte iba dokumenty povolené vašimi skupinami Active Directory.",
  Searches: "Vyhľadávania",
  "Searching Active Directory…": "Vyhľadáva sa v Active Directory…",
  "Searching…": "Vyhľadáva sa…",
  "Second approval": "Druhé schválenie",
  "Secondary controller": "Záložný kontrolér",
  "Secret access key": "Tajný prístupový kľúč",
  Section: "Sekcia",
  "Secure administration": "Zabezpečená administrácia",
  "Secured by Active Directory": "Zabezpečené pomocou Active Directory",
  "Security incident": "Bezpečnostný incident",
  Select: "Vybrať",
  "Select a group and a space.": "Vyberte skupinu a priestor.",
  "Select an Active Directory group.": "Vyberte skupinu Active Directory.",
  "Select an Active Directory user.": "Vyberte používateľa Active Directory.",
  "Select authorized groups in the audience. Use a dedicated security group for sensitive reports; verify the AD connector has synchronized that group and members.":
    "Vyberte oprávnené skupiny príjemcov. Pre citlivé správy použite samostatnú bezpečnostnú skupinu; overte synchronizáciu skupiny a členov konektorom AD.",
  "Select only necessary capabilities; check category restrictions.":
    "Vyberte iba potrebné oprávnenia; overte obmedzenia kategórií.",
  "Select the desired management account or group.":
    "Vyberte požadovaný správcovský účet alebo skupinu.",
  "Select the group and space in a new rule.":
    "Vyberte skupinu a priestor v novom pravidle.",
  "Select the imported CA, use LDAPS and port 636. Check attributes: sAMAccountName for login, mail for username and email, cn for groups. The mail attribute must be populated if you retain these values.":
    "Vyberte importovanú CA, LDAPS a port 636. Overte atribúty: sAMAccountName pre login, mail pre meno a e-mail, cn pre skupiny. Pri týchto hodnotách musí byť atribút mail vyplnený.",
  "Select the integration and expected flow: metrics or events.":
    "Vyberte integráciu a požadovaný tok: metriky alebo udalosti.",
  "Select the result and add the group.":
    "Vyberte výsledok a pridajte skupinu.",
  "Select the space, category, actual file language, title and description. Add the PDF, DOCX or XLSX file and change summary. Uploads undergo antivirus scanning; check the result before publication.":
    "Vyberte priestor, kategóriu, skutočný jazyk súboru, názov a popis. Pridajte PDF, DOCX alebo XLSX a súhrn zmien. Súbor podlieha antivírusovej kontrole; pred publikovaním overte výsledok.",
  "Select the view: reviews, controls, retention, exceptions or incidents.":
    "Vyberte zobrazenie: revízie, opatrenia, uchovávanie, výnimky alebo incidenty.",
  "Selected AD user": "Vybraný používateľ AD",
  "Selected document": "Vybraný dokument",
  "Select…": "Vyberte…",
  "Send report": "Odoslať správu",
  "Send template test": "Odoslať test šablóny",
  "Sender address": "Adresa odosielateľa",
  "Sending test…": "Odosiela sa test…",
  "Sending…": "Odosiela sa…",
  "Sensitive approval": "Citlivé schválenie",
  "Sensitive approvals": "Citlivé schválenia",
  "Sensitive content": "Citlivý obsah",
  "Sensitive document": "Citlivý dokument",
  "Sensitive documents": "Citlivé dokumenty",
  "Service account secret": "Tajomstvo služobného účtu",
  "Service health": "Stav služieb",
  "Service health shows dependency availability. Observability gathers operational signals, work queues and email deliveries. Audit log provides operation searches and their records. These screens have different purposes.":
    "Stav služieb ukazuje dostupnosť závislostí. Sledovanie prevádzky zbiera signály, fronty úloh a doručenia pošty. Audit vyhľadáva operácie a ich záznamy. Každá stránka má iný účel.",
  "Service temporarily unavailable. Try again.":
    "Služba je dočasne nedostupná. Skúste znova.",
  "Session diagnostics": "Diagnostika relácie",
  "Session expired": "Relácia vypršala",
  "Session expiry": "Platnosť relácie",
  "Set Manage, Publish and Archive/delete according to need. Manage is the prerequisite: the example below allows document management without publication or deletion. Also check spaces accessible to the identity.":
    "Podľa potreby nastavte správu, publikovanie a archiváciu/odstránenie. Správa je predpoklad: príklad umožňuje správu dokumentov bez publikácie či odstránenia. Overte aj priestory dostupné identite.",
  "Set up MFA": "Nastaviť MFA",
  "Setting saved.": "Nastavenie bolo uložené.",
  Settings: "Nastavenia",
  Severity: "Závažnosť",
  "Shared description (optional)": "Spoločný popis (voliteľný)",
  "Short-login attribute": "Atribút krátkeho prihlasovacieho mena",
  "Show all": "Zobraziť všetko",
  "Show navigation": "Zobraziť navigáciu",
  "Show password": "Zobraziť heslo",
  "Show privileged operations only": "Zobraziť iba privilegované operácie",
  "Show submenus": "Zobraziť podponuky",
  "Sign in": "Prihlásiť sa",
  "Sign in again": "Prihlásiť sa znova",
  "Sign in again to continue administration.":
    "Pre pokračovanie v administrácii sa prihláste znova.",
  "Sign in as a standard group member: the menu and preview should be accessible, while download and editing are denied. Also check a non-member account with no other rule granting this access.":
    "Prihláste sa bežným členom skupiny: ponuka a náhľad majú byť prístupné, sťahovanie a úpravy zamietnuté. Overte aj nečlena bez iného pravidla udeľujúceho prístup.",
  "Sign in to administration": "Prihlásiť sa do administrácie",
  "Sign out": "Odhlásiť sa",
  "Sign out from SSO": "Odhlásiť sa zo SSO",
  "Sign the account in at /moderator. Test granted actions and denial of ungranted actions, then verify it cannot open administrative configuration. Uploads and new versions retain an audit record.":
    "Prihláste účet na /moderator. Overte povolené akcie, zamietnutie nepovolených a neprístupnosť administratívnych nastavení. Nahratia aj nové verzie zachovávajú audit.",
  "Sign-in and permissions": "Prihlásenie a oprávnenia",
  "Sign-in source": "Zdroj prihlásenia",
  "Sign-in status": "Stav prihlásenia",
  "Signals requiring administrative review.":
    "Signály vyžadujúce kontrolu správcu.",
  "Signed access history": "Podpísaná história prístupov",
  "Signing in…": "Prihlasuje sa…",
  Simulate: "Simulovať",
  "Simulate effective access": "Simulovať skutočný prístup",
  "Slack webhook URL": "URL webhooku Slack",
  "Snapshot label": "Označenie snímky",
  "Sort by": "Zoradiť podľa",
  Source: "Zdroj",
  Space: "Priestor",
  "Space owners": "Vlastníci priestorov",
  Spaces: "Priestory",
  "Spaces and categories": "Priestory a kategórie",
  "Space…": "Priestor…",
  "Stale groups": "Neaktuálne skupiny",
  "Standard documents": "Bežné dokumenty",
  "Statement of applicability": "Vyhlásenie o uplatniteľnosti",
  Status: "Stav",
  "Status filter": "Filter stavu",
  "Status unavailable": "Stav nedostupný",
  "Still experiencing a problem?": "Problém stále pretrváva?",
  Storage: "Úložisko",
  "Storage and architecture": "Úložisko a architektúra",
  "Storage type": "Typ úložiska",
  "Strong password": "Silné heslo",
  Subject: "Predmet",
  Submit: "Odoslať",
  Success: "Úspech",
  "Summary queued for delivery.": "Súhrn bol zaradený na odoslanie.",
  Synchronization: "Synchronizácia",
  "Synchronization errors": "Chyby synchronizácie",
  "Synchronization in progress…": "Prebieha synchronizácia…",
  "Synchronization successful: {0} selected group(s) refreshed.":
    "Synchronizácia bola úspešná: obnovené vybrané skupiny: {0}.",
  Synchronize: "Synchronizovať",
  "Synchronize directory": "Synchronizovať adresár",
  "Synchronize, then associate access rules.":
    "Synchronizujte a potom priraďte pravidlá prístupu.",
  "Synchronized AD groups": "Synchronizované skupiny AD",
  System: "Systém",
  "TLS failure: check CA, chain, expiry and FQDN. Bind failure: check DN, password and account status. Zero results: check bases, filters and read permissions. A successful TLS test does not prove synchronization or ACLs work.":
    "Chyba TLS: overte CA, reťazec, platnosť a FQDN. Chyba bind: DN, heslo a stav účtu. Nulové výsledky: základy, filtre a čítacie práva. Úspešné TLS neoveruje synchronizáciu ani ACL.",
  "Teams webhook URL": "URL webhooku Teams",
  "Technical example": "Technický príklad",
  "Technical identifier": "Technický identifikátor",
  "Technical workshop: step-by-step configuration":
    "Technický postup: konfigurácia krok za krokom",
  "Temporary — expires": "Dočasné — vyprší",
  Test: "Test",
  "Test /moderator with a representative moderator account.":
    "Overte /moderator reprezentatívnym účtom moderátora.",
  "Test Entra ID": "Overiť Entra ID",
  "Test SSO proxy": "Overiť proxy SSO",
  "Test access before removing a previous administrator.":
    "Pred odobratím predchádzajúceho správcu overte prístup.",
  "Test alert sent to the configured channel.":
    "Skúšobné upozornenie bolo odoslané nastaveným kanálom.",
  "Test alert sent.": "Skúšobné upozornenie bolo odoslané.",
  "Test availability and permissions before using the target.":
    "Pred použitím cieľa overte dostupnosť a práva.",
  "Test connection": "Overiť spojenie",
  "Test delivery failed.": "Skúšobné doručenie zlyhalo.",
  "Test delivery failed. Check the configuration and logs.":
    "Skúšobné doručenie zlyhalo. Overte nastavenia a záznamy.",
  "Test email sent to the configured recipients.":
    "Skúšobný e-mail bol odoslaný nastaveným príjemcom.",
  "Test email sent.": "Skúšobný e-mail bol odoslaný.",
  "Test failed": "Test zlyhal",
  "Test failed. Check the destination, permissions and network connection.":
    "Test zlyhal. Overte cieľ, oprávnenia a sieťové spojenie.",
  "Test in progress": "Prebieha test",
  "Test passed · Inactive": "Test úspešný · Neaktívne",
  "Test passed: write, read and delete.":
    "Test úspešný: zápis, čítanie a odstránenie.",
  "Test readiness": "Overiť pripravenosť",
  "Test reading, preview and download separately. An admin account does not validate restrictions.":
    "Samostatne overte čítanie, náhľad a sťahovanie. Účet správcu neoveruje obmedzenia.",
  "Test sign-in at /admin with that account using SSO or AD as configured. Check the grant record, validity and active sessions. For a departure or incident, remove the grant, revoke relevant sessions and retest access.":
    "Overte prihlásenie účtu na /admin cez nastavené SSO či AD. Overte udelenie práv, platnosť a relácie. Pri odchode či incidente odoberte práva, zrušte príslušné relácie a znova overte prístup.",
  "Test the connection, then run synchronization.":
    "Overte spojenie a spustite synchronizáciu.",
  "Test the proxy and then the sign-in journey with a pilot user.":
    "Overte proxy a celý tok prihlásenia pilotným používateľom.",
  "Test, then verify data in the receiving tool.":
    "Otestujte a overte údaje v prijímajúcom nástroji.",
  "Testing…": "Testuje sa…",
  "Text size": "Veľkosť textu",
  "The /metrics endpoint stays accessible only from the API private network. Keep secrets and certificates in the infrastructure secrets manager.":
    "Koncový bod /metrics je dostupný iba zo súkromnej siete API. Tajomstvá a certifikáty uchovávajte v správcovi tajomstiev infraštruktúry.",
  "The API manages graphTenantId, graphClientId, graphSender, graphCertificatePem and graphPrivateKeyPem. If the form does not expose these fields, have an operator use the administrative channels API; do not store a private key in Advanced settings. Preserve other channel settings when updating.":
    "API spravuje graphTenantId, graphClientId, graphSender, graphCertificatePem a graphPrivateKeyPem. Ak formulár polia neobsahuje, operátor použije administratívne API kanálov. Súkromný kľúč nedávajte do rozšírených nastavení; pri aktualizácii zachovajte ostatné kanály.",
  "The Moderators menu defines document managers and their scope. Their dedicated workspace is available at /moderator. Test permissions with a real moderator account: an administrator session does not validate moderator restrictions.":
    "Ponuka moderátorov určuje správcov dokumentov a rozsah. Ich priestor je /moderator. Testujte skutočným moderátorom: relácia správcu neoveruje obmedzenia moderátora.",
  "The Storage menu configures available document storage targets. Test availability before use. A complete backup includes PostgreSQL and files; test restoration in an isolated environment and do not delete production volumes during an update.":
    "Ponuka úložiska nastavuje ciele dokumentov. Pred použitím overte dostupnosť. Úplná záloha zahŕňa PostgreSQL aj súbory; obnovu skúšajte izolovane a pri aktualizácii neodstraňujte produkčné zväzky.",
  "The TOTP key is a secret, not a value for a screenshot. Keep verified fallback access before changing password or MFA. If a code is rejected, check device time and use a current code.":
    "Kľúč TOTP je tajomstvo, nie údaj na snímku. Pred zmenou hesla či MFA overte záložný prístup. Pri zamietnutom kóde overte čas zariadenia a použite aktuálny kód.",
  "The administrator role grants access to sensitive configuration. Entra application assignment does not replace an ISMS grant. The primary account is protected from deletion; keep a fallback account without granting an entire business group.":
    "Rola správcu sprístupňuje citlivé nastavenia. Priradenie aplikácie Entra nenahrádza udelenie práv ISMS. Hlavný účet je chránený; zachovajte záložný účet bez udelenia práv celej obchodnej skupine.",
  "The administrator session is closed.": "Relácia správcu je ukončená.",
  "The authentication service is temporarily unavailable.":
    "Autentifikačná služba je dočasne nedostupná.",
  "The certificate exceeds the 48 KiB size limit.":
    "Certifikát prekračuje limit 48 KiB.",
  "The current SSO proxy does not support a client certificate: uploading one in Entra does not replace the secret. Microsoft Graph or LDAPS CA certificates do not configure this SSO. For sign-in loops, check URI, assignment, secret expiry, HTTPS cookies and ISMS privileges before disabling any protection.":
    "Súčasný proxy SSO nepodporuje klientsky certifikát: nahratie do Entra nenahrádza tajomstvo. Certifikáty Graph ani CA LDAPS nenastavujú SSO. Pri slučkách overte URI, priradenie, platnosť tajomstva, HTTPS cookies a práva ISMS pred vypínaním ochrany.",
  "The dashboard summarizes indicators and items requiring action. Sensitive changes must remain traceable. Permissions are enforced by the API: hiding a button is not an authorization control.":
    "Prehľad sumarizuje indikátory a položky vyžadujúce akciu. Citlivé zmeny musia zostať dohľadateľné. Práva vynucuje API: skrytie tlačidla nie je kontrola oprávnení.",
  "The document upload failed.": "Nahratie dokumentu zlyhalo.",
  "The example.test and example.com domains, names and paths below are illustrative. Adapt them to your environment; these examples do not change any configuration.":
    "Domény example.test a example.com, názvy a cesty nižšie sú príklady. Prispôsobte ich prostrediu; príklady nemenia žiadne nastavenia.",
  "The file exceeds 50 MB.": "Súbor prekračuje 50 MB.",
  "The file is empty.": "Súbor je prázdny.",
  "The image is automatically resized and compressed before upload.":
    "Obrázok sa pred nahratím automaticky zmenší a skomprimuje.",
  "The isms-portal_observability network is dedicated to authorized collectors. It is not internal and exposes no host ports; an external Docker collector can explicitly join it.":
    "Sieť isms-portal_observability je určená oprávneným zberačom. Nie je interná a nezverejňuje porty hostiteľa; externý zberač Docker sa môže výslovne pripojiť.",
  "The list uses twenty documents per page. Title search covers all pages. Sorting lets you compare latest updates, publication dates or states. The timeline shows key dates and versions.":
    "Zoznam zobrazuje 20 dokumentov na stránku. Vyhľadávanie názvu pokrýva všetky stránky. Zoradenie porovná aktualizácie, publikácie či stavy. Časová os ukazuje dôležité dátumy a verzie.",
  "The log retains operation records. Use it to find an action, its context and its result.":
    "Denník uchováva záznamy operácií. Vyhľadajte akciu, jej kontext a výsledok.",
  "The logo must be a valid PNG, JPEG or WebP image smaller than 20 MiB.":
    "Logo musí byť platný obrázok PNG, JPEG alebo WebP menší než 20 MiB.",
  "The logo must be smaller than 256 KiB.": "Logo musí byť menšie než 256 KiB.",
  "The operation failed. Check the configuration and try again.":
    "Operácia zlyhala. Overte konfiguráciu a skúste znova.",
  "The photo must be smaller than 256 KiB.":
    "Fotografia musí byť menšia než 256 KiB.",
  "The report could not be sent.": "Správu sa nepodarilo odoslať.",
  "The report could not be sent. Please try again.":
    "Správu sa nepodarilo odoslať. Skúste znova.",
  "The request could not be sent.": "Žiadosť sa nepodarilo odoslať.",
  "The review queue distinguishes overdue, in-progress and completed items. Check participants, due date and the relevant document. Authorized moderators and administrators record a decision with a justification retained in the review record.":
    "Front revízií rozlišuje položky po termíne, prebiehajúce a dokončené. Overte účastníkov, termín a dokument. Oprávnený moderátor alebo správca zaznamená rozhodnutie s uchovaným odôvodnením.",
  "The session check is taking too long.": "Overenie relácie trvá príliš dlho.",
  "The title and logo are displayed on sign-in, the user portal and administration.":
    "Názov a logo sa zobrazujú pri prihlásení, na portáli a v administrácii.",
  "The trash does not replace backups. Do not confuse archiving with deletion.":
    "Kôš nenahrádza zálohy. Nezamieňajte archiváciu s odstránením.",
  "The web frontend communicates with an API that enforces business rules. PostgreSQL stores data and audit records; Redis transports asynchronous tasks; a worker processes jobs; ClamAV scans files. The proxy exposes the portal over HTTPS.":
    "Webové rozhranie komunikuje s API vynucujúcim pravidlá. PostgreSQL uchováva údaje a audit, Redis prenáša asynchrónne úlohy, worker ich spracúva a ClamAV kontroluje súbory. Proxy sprístupňuje portál cez HTTPS.",
  "This SSO requests openid profile email offline_access scopes, with admin consent. Do not add Mail.Send or Directory.Read.All just to sign a user in. Microsoft Graph email delivery is a separate integration.":
    "SSO vyžaduje rozsahy openid profile email offline_access so súhlasom správcu. Pre prihlásenie nepridávajte Mail.Send ani Directory.Read.All. Odosielanie pošty cez Graph je samostatná integrácia.",
  "This area contains your profile settings and the security options available for your account.":
    "Táto oblasť obsahuje nastavenia profilu a bezpečnostné možnosti vášho účtu.",
  "This file cannot be displayed.": "Tento súbor nemožno zobraziť.",
  "This group contains {0} members. Confirm full administrative privileges?":
    "Táto skupina má {0} členov. Potvrdiť plné práva správcu?",
  "This group contains {0} members. Continue?":
    "Táto skupina má {0} členov. Pokračovať?",
  "This justification will be retained with the decision author and date.":
    "Odôvodnenie sa uchová s autorom a dátumom rozhodnutia.",
  "This menu groups available monitoring integrations. Configure and test each integration with its receiving service.":
    "Táto ponuka združuje integrácie sledovania. Nastavte a overte každú s prijímajúcou službou.",
  "This menu manages annual incident reports and their audience. It is separate from incident and corrective action tracking in ISMS governance.":
    "Táto ponuka spravuje ročné správy o incidentoch a ich publikum. Je oddelená od sledovania incidentov a nápravných opatrení v riadení ISMS.",
  "This menu manages certificate authorities used for directory connections. Import the appropriate trust chain and check validity dates before testing LDAPS.":
    "Táto ponuka spravuje certifikačné autority pre adresár. Importujte správny reťazec dôvery a pred testom LDAPS overte platnosť.",
  "This synchronized group may return during the next synchronization. ":
    "Táto synchronizovaná skupina sa môže pri ďalšej synchronizácii obnoviť. ",
  "This synchronized group may return during the next synchronization. {0} associated rule(s) will be deleted. Continue?":
    "Táto synchronizovaná skupina sa môže pri ďalšej synchronizácii obnoviť. Odstráni sa {0} priradených pravidiel. Pokračovať?",
  "This technical configuration is for settings whose purpose you understand. Prefer a dedicated menu when available.":
    "Technická konfigurácia slúži nastaveniam, ktorých účel poznáte. Ak je dostupná samostatná ponuka, uprednostnite ju.",
  Timeline: "Časová os",
  Title: "Názov",
  "Title and change summary are required.": "Názov a súhrn zmien sú povinné.",
  "To correct only language, title, description or category, use Edit and save metadata without attaching a new file. To replace content, use New version, attach the file and describe changes.":
    "Pre zmenu jazyka, názvu, popisu či kategórie použite úpravu metadát bez súboru. Na náhradu obsahu použite Nová verzia, priložte súbor a opíšte zmeny.",
  "To diagnose a problem, record the time, action and document, then review audit records, jobs and health. A green indicator does not guarantee a complete user journey works: also verify the relevant operation.":
    "Pri diagnostike zaznamenajte čas, akciu a dokument a preskúmajte audit, úlohy a stav služieb. Zelený indikátor nezaručuje celý používateľský tok: overte príslušnú operáciu.",
  "To read": "Na čítanie",
  "Too many attempts. Wait before trying again.":
    "Príliš veľa pokusov. Pred opakovaním počkajte.",
  Topic: "Téma",
  "Topic navigation": "Navigácia tém",
  Total: "Celkom",
  "Total incidents": "Celkový počet incidentov",
  "Tracked years": "Sledované roky",
  "Trusted certificates": "Dôveryhodné certifikáty",
  "Try another search or browse a different section.":
    "Skúste iné vyhľadávanie alebo inú sekciu.",
  Type: "Typ",
  "UTC events without secrets.": "Udalosti UTC bez tajomstiev.",
  "Unable to load email history.": "Históriu e-mailov sa nepodarilo načítať.",
  "Unable to load requests.": "Žiadosti sa nepodarilo načítať.",
  "Unable to load requests. Sign in to the portal and try again.":
    "Žiadosti sa nepodarilo načítať. Prihláste sa na portál a skúste znova.",
  "Unable to refresh permissions.": "Práva sa nepodarilo obnoviť.",
  Unavailable: "Nedostupné",
  "Unexpected error.": "Neočakávaná chyba.",
  Unknown: "Neznáme",
  "Unknown browser": "Neznámy prehliadač",
  "Unknown device": "Neznáme zariadenie",
  "Unknown system": "Neznámy systém",
  "Unsupported format: PDF, DOCX or XLSX required.":
    "Nepodporovaný formát: vyžaduje sa PDF, DOCX alebo XLSX.",
  "Update failed.": "Aktualizácia zlyhala.",
  Updated: "Aktualizované",
  Upload: "Nahrať",
  "Upload a document": "Nahrať dokument",
  "Upload a new version": "Nahrať novú verziu",
  "Upload a version": "Nahrať verziu",
  "Upload and scan": "Nahrať a skontrolovať",
  "Upload new version": "Nahrať novú verziu",
  "Uploading and managing documents": "Nahrávanie a správa dokumentov",
  Urgency: "Naliehavosť",
  "Use Restore, then check status, version, preview and portal access. Also check the review queue; do not assume restoration automatically republishes the document or recreates all notifications.":
    "Použite obnovenie a overte stav, verziu, náhľad a prístup na portáli. Overte aj front revízií; obnovenie nemusí automaticky publikovať dokument ani vytvoriť všetky upozornenia.",
  "Use Save and send test email to an authorized test mailbox. This button sends a real message. Check delivery history in Observability and actual receipt, including junk mail and quarantine.":
    "Použite Uložiť a odoslať skúšobný e-mail na oprávnenú skúšobnú schránku. Tlačidlo odošle skutočnú správu. Overte históriu v sledovaní prevádzky a doručenie vrátane spamu a karantény.",
  "Use Test in this menu. Next select this CA in the LDAPS connector and test directory connectivity: importing alone does not enable LDAPS on the domain controller.":
    "Použite Test v tejto ponuke. Potom vyberte CA v konektore LDAPS a overte spojenie: samotný import nezapína LDAPS na doménovom kontroléri.",
  "Use a dedicated menu when available; never share secrets.":
    "Použite samostatnú ponuku, ak je dostupná; nikdy nezdieľajte tajomstvá.",
  "Use a non-sensitive test document and check viewing as a standard reader. Correlate an issue with its time, resource and audit log before changing configuration.":
    "Použite necitlivý skúšobný dokument a overte bežným čitateľom. Pred zmenou nastavení prepojte problém s časom, prostriedkom a auditom.",
  "Use my credentials": "Použiť moje prihlasovacie údaje",
  "Use proxy diagnostics and tests, then verify sign-in with a pilot user and their documents. Retain a fallback sign-in method. Microsoft authentication does not replace document access rules.":
    "Použite diagnostiku a testy proxy a overte prihlásenie pilotného používateľa a jeho dokumenty. Zachovajte záložný spôsob prihlásenia. Autentifikácia Microsoft nenahrádza práva k dokumentom.",
  "Use restoration if offered in the trash.":
    "Použite obnovenie, ak je dostupné v koši.",
  "Use search, a section or a category. Format, language and sensitivity filters can be combined and shared through the URL.":
    "Použite vyhľadávanie, sekciu alebo kategóriu. Filtre formátu, jazyka a citlivosti možno kombinovať a zdieľať cez URL.",
  "Use the header FR/EN buttons to change interface language, including help. Change file language separately in Edit document; a logo or title does not translate document content.":
    "Jazyk rozhrania aj pomocníka zmeňte tlačidlami FR/EN/ES/SK v hlavičke. Jazyk súboru nastavte samostatne pri úprave dokumentu; logo ani názov obsah neprekladajú.",
  "Use the publication, approval, review or report template test with an authorized recipient. This sends real email and does not by itself validate recipient calculation for an actual event.":
    "Otestujte šablónu publikácie, schválenia, revízie či hlásenia oprávneným príjemcom. Odosiela skutočný e-mail a sama neoveruje výpočet príjemcov skutočnej udalosti.",
  User: "Používateľ",
  "User comment": "Komentár používateľa",
  "User filter": "Filter používateľov",
  "User identity": "Identita používateľa",
  "User requests": "Žiadosti používateľov",
  "User sign-in is temporarily unavailable. Contact your administrator.":
    "Prihlásenie používateľov je dočasne nedostupné. Kontaktujte správcu.",
  Username: "Používateľské meno",
  "Username attribute": "Atribút používateľského mena",
  "Users can request additional permissions and report document issues. Check the requester, resource, reason and scope before accepting or rejecting; a request does not grant access by itself.":
    "Používatelia môžu žiadať ďalšie práva a hlásiť problémy dokumentov. Pred prijatím či zamietnutím overte žiadateľa, prostriedok, dôvod a rozsah; samotná žiadosť neudeľuje prístup.",
  Valid: "Platné",
  "Valid from": "Platné od",
  "Validation and tracking": "Overenie a sledovanie",
  "Verify an upload and read, then backups of files and PostgreSQL.":
    "Overte nahratie a čítanie, potom zálohy súborov a PostgreSQL.",
  "Verify the session, resolved AD groups and accessible documents before expanding assignments. Administrator and moderator privileges are configured separately in ISMS: Entra assignment does not grant them. Keep AD sign-in and a fallback account operational.":
    "Pred rozšírením priradení overte reláciu, skupiny AD a dokumenty. Práva správcu a moderátora sa nastavujú samostatne v ISMS; priradenie Entra ich neudeľuje. Zachovajte funkčné prihlásenie AD a záložný účet.",
  Version: "Verzia",
  View: "Zobraziť",
  "View annual reports published by your administrator.":
    "Zobrazte ročné správy publikované správcom.",
  "View essential signals and prepare integrations without exposing metrics to the Internet.":
    "Zobrazte hlavné signály a pripravte integrácie bez zverejnenia metrík na internete.",
  "View summary and lessons learned": "Zobraziť súhrn a poznatky",
  "Views and bulk: prepare a selection and check each document before a bulk operation. KPI/KRI dashboard: compare counters with review, control, incident and approval lists. Before reminding, check participants, mail attributes and email history in Observability.":
    "Zobrazenia a dávky: pripravte výber a overte každý dokument pred hromadnou operáciou. KPI/KRI: porovnajte počítadlá so zoznamami revízií, opatrení, incidentov a schválení. Pred pripomienkou overte účastníkov, mail a históriu doručovania.",
  "Visual identity saved.": "Vizuálna identita bola uložená.",
  Waiting: "Čaká sa",
  "Watermark position": "Poloha vodoznaku",
  "Watermark preview": "Náhľad vodoznaku",
  Welcome: "Vitajte",
  "What to check": "Čo overiť",
  "When editing, the name and new credentials can be changed; type, bucket and location are fixed. To change location, prepare a new target and a controlled migration. Back up PostgreSQL and files together, then test an isolated restoration.":
    "Pri úprave možno zmeniť názov a prihlasovacie údaje; typ, bucket a umiestnenie sú pevné. Pre presun pripravte nový cieľ a kontrolovanú migráciu. Zálohujte PostgreSQL aj súbory a overte izolovanú obnovu.",
  "Window view": "Dlaždicové zobrazenie",
  Windows: "Dlaždice",
  "Without a selected group, the report is visible to all authenticated users.":
    "Bez vybratej skupiny je správa viditeľná všetkým prihláseným používateľom.",
  "Work item pagination": "Stránkovanie úloh",
  "Working…": "Pracuje sa…",
  Year: "Rok",
  "You are not allowed to preview this document.":
    "Nemáte oprávnenie na náhľad dokumentu.",
  "You are now signed out.": "Ste odhlásený.",
  "Your access summary": "Súhrn vášho prístupu",
  "Your decision is required.": "Vyžaduje sa vaše rozhodnutie.",
  "Your identity does not have the administrator role.":
    "Vaša identita nemá rolu správcu.",
  "Your personal reading list is empty.":
    "Váš osobný zoznam na čítanie je prázdny.",
  "Your session cannot access this page.":
    "Vaša relácia nemá prístup k tejto stránke.",
  "Your session has expired.": "Platnosť relácie vypršala.",
  "Zoom in": "Priblížiť",
  "Zoom level": "Úroveň priblíženia",
  "Zoom out": "Oddialiť",
  "application failures over 24 hours": "zlyhania aplikácie za 24 hodín",
  "archive / delete": "archivovať / odstrániť",
  "authorized document": "povolený dokument",
  "authorized documents": "povolené dokumenty",
  "available services": "dostupné služby",
  categories: "kategórie",
  "changed rule(s)": "zmenené pravidlá",
  "denials in the last 24 hours": "zamietnutia za posledných 24 hodín",
  "document storage available": "úložisko dokumentov dostupné",
  documents: "dokumenty",
  "domain published by Nginx": "doména zverejnená cez Nginx",
  edit: "upraviť",
  "en-GB": "sk-SK",
  failed: "zlyhalo",
  "failures in loaded logs": "zlyhania v načítaných záznamoch",
  false: "false",
  groups: "skupiny",
  help: "pomocník",
  "high-priority alerts": "upozornenia s vysokou prioritou",
  "incident(s) selected": "vybrané incidenty",
  "item(s) will move to": "položky sa presunú do",
  items: "položky",
  "items to review": "položky na kontrolu",
  "local-admin": "miestny správca",
  "member(s)": "členovia",
  members: "členovia",
  "next version": "ďalšia verzia",
  of: "z",
  "open document reports": "otvorené hlásenia dokumentov",
  "open reports": "otvorené hlásenia",
  "open security incidents": "otvorené bezpečnostné incidenty",
  "owner(s) changed": "zmenení vlastníci",
  "pending access requests": "čakajúce žiadosti o prístup",
  publish: "publikovať",
  requests: "žiadosti",
  rules: "pravidlá",
  "server IP address": "IP adresa servera",
  space: "priestor",
  spaces: "priestory",
  "spaces without owner": "priestory bez vlastníka",
  "storage used": "využité úložisko",
  "synchronization errors": "chyby synchronizácie",
  "unread notifications": "neprečítané upozornenia",
  "{0} associated rule(s) will be deleted. Continue?":
    "Odstráni sa {0} priradených pravidiel. Pokračovať?",
  "{0} selected group(s) refreshed.": "Obnovené vybrané skupiny: {0}.",
  "{0} update(s) since your last visit": "Novinky od poslednej návštevy: {0}",
  "· in use": "· používa sa",
  "A type makes some fields mandatory before publication and can number the reference automatically (e.g. PRO-001). It applies to documents whose ged.documentType field equals its identifier.":
    "Typ robí niektoré polia povinnými pred zverejnením a môže automaticky číslovať referenciu (napr. PRO-001). Platí pre dokumenty, ktorých pole ged.documentType sa rovná jeho identifikátoru.",
  "All (except quarantine)": "Všetky (okrem karantény)",
  "Annex of": "Príloha k",
  "Anomaly detected": "Zistená anomália",
  "Audit integrity and time-stamping": "Integrita auditu a časové pečiatky",
  "Awaiting chaining": "Čaká na zreťazenie",
  "Being edited by": "Upravuje",
  "Bulk export": "Hromadný export",
  "Chain intact": "Reťazec je neporušený",
  "Check out for editing": "Rezervovať na úpravu",
  "Checked out by you until": "Rezervované vami do",
  Comments: "Komentáre",
  Configured: "Nakonfigurovaná",
  "Copied link, reference or identifier":
    "Skopírovaný odkaz, referencia alebo identifikátor",
  "Create type": "Vytvoriť typ",
  "Delete this type? Documents keep their value, without checks.":
    "Odstrániť tento typ? Dokumenty si ponechajú hodnotu, bez kontrol.",
  "Document management": "Správa dokumentov",
  "Document type saved.": "Typ dokumentu uložený.",
  "Document types": "Typy dokumentov",
  "Download ZIP": "Stiahnuť ZIP",
  Drafts: "Koncepty",
  "Each audit event is chained to the previous one (SHA-256). The chain is sealed periodically and, when an RFC 3161 time-stamp authority is configured (TSA_URL), each seal and each file receives a token verifiable with openssl ts -verify.":
    "Každá udalosť auditu je zreťazená s predchádzajúcou (SHA-256). Reťazec sa pravidelne pečatí a ak je nakonfigurovaná autorita časových pečiatok RFC 3161 (TSA_URL), každá pečať a každý súbor dostane token overiteľný príkazom openssl ts -verify.",
  Events: "Udalosti",
  "Events checked": "Overené udalosti",
  "Extend check-out": "Predĺžiť rezerváciu",
  "Follow this document": "Sledovať tento dokument",
  "GED: export, types and evidence": "GED: export, typy a dôkazy",
  "GED: export and evidence": "GED: export a dôkazy",
  "Has annex": "Má prílohu",
  Hash: "Odtlačok",
  "Identifier (ged.documentType)": "Identifikátor (ged.documentType)",
  Indexed: "Indexované",
  "Indexed (OCR)": "Indexované (OCR)",
  Link: "Prepojiť",
  "Link type": "Typ prepojenia",
  "Linked documents": "Prepojené dokumenty",
  "Name (English)": "Názov (anglicky)",
  "Name (French)": "Názov (francúzsky)",
  "No linked document.": "Žiadny prepojený dokument.",
  "Not configured (TSA_URL)": "Nenakonfigurovaná (TSA_URL)",
  "Not indexable": "Nedá sa indexovať",
  Numbering: "Číslovanie",
  "Page (optional)": "Strana (voliteľné)",
  "Post comment": "Pridať komentár",
  "Reference prefix (optional)": "Predpona referencie (voliteľné)",
  Release: "Uvoľniť",
  "Required fields": "Povinné polia",
  "Required fields (comma-separated)": "Povinné polia (oddelené čiarkami)",
  "Restore this version? It becomes the new current version and must be published again.":
    "Obnoviť túto verziu? Stane sa aktuálnou verziou a musí sa znova zverejniť.",
  "Sealed on": "Zapečatené",
  "See also": "Pozri tiež",
  Summary: "Zhrnutie",
  "Superseded by": "Nahradené dokumentom",
  Supersedes: "Nahrádza",
  "Target document": "Cieľový dokument",
  "Time-stamp": "Časová pečiatka",
  "Time-stamp authority": "Autorita časových pečiatok",
  "Time-stamped seals": "Pečate s časovou pečiatkou",
  Unfollow: "Prestať sledovať",
  "Verify integrity": "Overiť integritu",
  "Version history": "História verzií",
  "Your comment": "Váš komentár",
  "ZIP archive of the latest clean version of each document, with manifest.csv and manifest.json (metadata, SHA-256, time-stamp). Limit: 1,000 documents and 2 GB.":
    "Archív ZIP s poslednou čistou verziou každého dokumentu, s manifest.csv a manifest.json (metadáta, SHA-256, časová pečiatka). Limit: 1 000 dokumentov a 2 GB.",
  page: "strana",
  "Accepted formats: PDF, Word, Excel, PowerPoint, PNG/JPEG images, TXT and CSV (sensitive documents: PDF, DOCX or XLSX). Users view them in read-only mode.":
    "Podporované formáty: PDF, Word, Excel, PowerPoint, obrázky PNG/JPEG, TXT a CSV (citlivé dokumenty: PDF, DOCX alebo XLSX). Používatelia ich vidia iba na čítanie.",
  "Accepted formats: PDF, Word, Excel, PowerPoint, PNG/JPEG images, TXT and CSV, up to 50 MB (sensitive documents: PDF, DOCX or XLSX).":
    "Podporované formáty: PDF, Word, Excel, PowerPoint, obrázky PNG/JPEG, TXT a CSV, najviac 50 MB (citlivé dokumenty: PDF, DOCX alebo XLSX).",
  "Allow external sharing": "Povoliť externé zdieľanie",
  "Authority URL (TSA)": "URL autority (TSA)",
  "Cancel request": "Zrušiť žiadosť",
  Copy: "Kopírovať",
  "Create link": "Vytvoriť odkaz",
  "Current configuration comes from the server TSA_* variables; saving here replaces it.":
    "Aktuálna konfigurácia pochádza z premenných TSA_* servera; uloženie tu ju nahradí.",
  Decline: "Odmietnuť",
  Declined: "Odmietnutá",
  "Duration (days)": "Trvanie (dni)",
  "Electronic signatures": "Elektronické podpisy",
  "Enable time-stamping": "Zapnúť časové pečiatky",
  "External sharing": "Externé zdieľanie",
  "External sharing is disabled by the administrator.":
    "Externé zdieľanie vypol správca.",
  "External sharing saved.": "Externé zdieľanie uložené.",
  "GED options": "Možnosti GED",
  "I confirm that I electronically sign this version of the document, which I have read.":
    "Potvrdzujem, že elektronicky podpisujem túto verziu dokumentu, ktorú som si prečítal(a).",
  "Max. downloads": "Max. stiahnutí",
  "Maximum link duration (days)": "Maximálna platnosť odkazu (dni)",
  "Message (optional)": "Správa (voliteľné)",
  "Only published documents can be shared.":
    "Zdieľať možno iba zverejnené dokumenty.",
  "Optional. Once enabled, the worker time-stamps every file, audit seal and signature with the chosen authority (a qualified eIDAS provider is recommended).":
    "Voliteľné. Po zapnutí worker opatrí časovou pečiatkou každý súbor, pečať auditu a podpis u zvolenej autority (odporúča sa kvalifikovaný poskytovateľ eIDAS).",
  "Password (optional)": "Heslo (voliteľné)",
  "Policy OID (optional)": "OID politiky (voliteľné)",
  "RFC 3161 time-stamping": "Časové pečiatky RFC 3161",
  "Reason for declining": "Dôvod odmietnutia",
  "Remove the stored password": "Odstrániť uložené heslo",
  "Request signatures": "Požiadať o podpisy",
  Revoked: "Zrušený",
  "Sensitive documents cannot be shared externally.":
    "Citlivé dokumenty nemožno zdieľať externe.",
  "Share link": "Odkaz na zdieľanie",
  Sign: "Podpísať",
  "Signature certificate (PDF)": "Certifikát podpisu (PDF)",
  Signed: "Podpísané",
  "Signer e-mails, comma-separated": "E-maily podpisujúcich oddelené čiarkami",
  Signers: "Podpisujúci",
  "Temporary download links for people without an account. Limited to published, non-sensitive documents; every access is audited. Disabling revokes every active link.":
    "Dočasné odkazy na stiahnutie pre osoby bez účtu. Iba pre zverejnené necitlivé dokumenty; každý prístup sa audituje. Vypnutím sa zrušia všetky aktívne odkazy.",
  "Test the authority": "Otestovať autoritu",
  "This link is shown only once.": "Tento odkaz sa zobrazí iba raz.",
  "Time-stamping saved.": "Časové pečiatky uložené.",
  "Token received": "Token prijatý",
  "Unchanged when empty": "Bez zmeny, ak je prázdne",
  "Unsupported format: PDF, DOCX, XLSX, PPTX, PNG, JPEG, TXT or CSV required.":
    "Nepodporovaný formát: vyžaduje sa PDF, DOCX, XLSX, PPTX, PNG, JPEG, TXT alebo CSV.",
  "Username (optional)": "Používateľské meno (voliteľné)",
  "You are not allowed to share this document.":
    "Nemáte oprávnenie zdieľať tento dokument.",
  "download(s)": "stiahnutí",
  "expires on": "platí do",
  "requested by": "požiadal(a)",
  "time-stamped": "s časovou pečiatkou",
  unlimited: "neobmedzene",
  "Being edited": "Upravuje sa",
  "Checked out by you": "Rezervované vami",
  "Document viewer modules": "Moduly prehliadača dokumentov",
  "Modules saved.": "Moduly uložené.",
  "A disabled module disappears from the viewer for every user and its API is refused. Existing data is kept and reappears when the module is enabled again. External sharing is configured below.":
    "Vypnutý modul zmizne z prehliadača pre všetkých používateľov a jeho API je odmietnuté. Existujúce údaje sa zachovajú a znovu sa zobrazia po opätovnom zapnutí. Externé zdieľanie sa nastavuje nižšie.",
  "External link only (no file)": "Iba externý odkaz (bez súboru)",
  "External link (http or https)": "Externý odkaz (http alebo https)",
  "Small image (optional)": "Malý obrázok (voliteľné)",
  "External link": "Externý odkaz",
  "Open external link": "Otvoriť externý odkaz",
  Lifetime: "Doživotne",
  "User added and email sent.": "Používateľ bol pridaný a e-mail odoslaný.",
  "User added; no email could be sent.":
    "Používateľ bol pridaný; e-mail sa nepodarilo odoslať.",
  "Only the users listed here can create a sensitive document and share it with named people, for a chosen period or for life.":
    "Citlivý dokument môžu vytvárať a menovite zdieľať iba tu uvedení používatelia, na zvolené obdobie alebo doživotne.",
  "Search the directory (name, sign-in) or type an email":
    "Hľadať v adresári (meno, prihlasovacie meno) alebo zadať e-mail",
  "Display name (optional)": "Zobrazované meno (voliteľné)",
  "Add and notify by email": "Pridať a upozorniť e-mailom",
  "Authorised users": "Oprávnení používatelia",
  "No user designated.": "Nie je určený žiadny používateľ.",
  "added by": "pridal",
  "Active shares": "Aktívne zdieľania",
  "No active share.": "Žiadne aktívne zdieľanie.",
  by: "od",
  expires: "vyprší",
  "No match in the directory.": "V adresári sa nič nenašlo.",
  "Shared; email sent.": "Zdieľané; e-mail odoslaný.",
  "Shared; no email could be sent.": "Zdieľané; e-mail sa nepodarilo odoslať.",
  "Share this sensitive document": "Zdieľať tento citlivý dokument",
  "Recipient sign-in name or email": "Prihlasovacie meno alebo e-mail príjemcu",
  "24 hours": "24 hodín",
  "7 days": "7 dní",
  "30 days": "30 dní",
  "90 days": "90 dní",
  "Specific date": "Konkrétny dátum",
  "Expires on": "Vyprší dňa",
  Share: "Zdieľať",
  active: "aktívny",
  expired: "vypršaný",
  revoked: "zrušený",
  "Sensitive documents shared with me": "Citlivé dokumenty zdieľané so mnou",
  until: "do",
  lifetime: "doživotne",
  "Sensitive document (watermarked, shared by name only)":
    "Citlivý dokument (vodoznak, zdieľanie iba menovite)",
  "Saved.": "Uložené.",
  "Page middle": "Stred strany",
  Apply: "Použiť",
  "Remove link": "Odstrániť odkaz",
  "Link removed.": "Odkaz bol odstránený.",
  "Added lines": "Pridané riadky",
  "Compare with current version": "Porovnať s aktuálnou verziou",
  "Current version": "Aktuálna verzia",
  "Different files": "Rozdielne súbory",
  "Identical files": "Identické súbory",
  "Identical text": "Identický text",
  "Indexed text is unavailable for comparison.":
    "Indexovaný text nie je dostupný na porovnanie.",
  Navigation: "Navigácia",
  "Partial comparison": "Čiastočné porovnanie",
  "Previous version": "Predchádzajúca verzia",
  "Removed lines": "Odstránené riadky",
  "Version comparison": "Porovnanie verzií",
  "Retention until": "Uchovávať do",
  "Expired: a new request is required":
    "Platnosť vypršala: je potrebná nová žiadosť",
  "Usable until": "Použiteľné do",
  "Requested reason": "Požadovaný dôvod",
  Yes: "Áno",
  No: "Nie",
  "No date": "Bez dátumu",
};

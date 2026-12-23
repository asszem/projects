# For Human Usage - AI agents do not touch this file
Review and plan every detail page with ChatGPT and then bring the implementation tasks here. 
Do not use Codex for what ChatGPT can do

# Todo

feat: editor mode. IDKFA enables editor buttons. One is Enter Edit mode, which enables the contextual editor. Other is to display header ids, which will display configuration keys so i can easily find that config item. another toggle button is to display visual helper lines, like the grid on main page.

## Project pages
feat: Have the hero image be different from a section image
feat: in configuration consolidate media with sections, so I can easily find all configuration for a section in one location

# Later

## Mockup Phones
- the fake status bar should be transparent, so use the background of the images and fake it. the battery indicator is off, copy exactly how it looks like on an iPhone.
- Find better angled real photos
https://share.gemini.google/bCDcxlEeQd4Z
https://unblast.com/phone-mockup-generator/ 

- Test how those look on mobiles
- feat: phoneHighlights feature to add 1-3 highlighted part above the pictures 

# Content

## Ma Megcsinálom
Ma megcsinálom oldal normális szöveg
Ma meg app intro a Threadses posztom alapján, lelkesen, kézzel írva, a képeket ehhez szabva 
Linkek threadshe

Miért kell az n+1-edik todo appra? A todo appok a webes fejlesztés helló worldjei. Valami mást akartam, és azt amit én magam is használnék a meglévő konkurencia mellett.

Imádtam a todo appokat, Asana,todoist,remember the milk,Google tasks,todoist, vimben todo.txt, Bullet Journal,etc
Van amikor hasznos a címkézés és komplex szervezés de van amikor csak a lényeget szeretném.
A ma megcsinálom ilyen

## Profil page

About page written by me by hand and in other column the same witthe by AI in a fun and sarcastic way
Display the prompt I was given to AI
Have the front page displayed this

### Human version
#### Rövid bevezető
Soha nem élveztem annyira a szoftverfejlesztést, mint ma. 
Az AI számomra olyan kreatív alkotói lehetőséget nyitott meg, amelyről nem is álmodtam. 

Bár szeretek kódot írni, mivel autodidakta módon tanultam, soha nem éreztem magam igazán kiemelkedőnek benne. Ezért elég hamar eljutottam a saját határaimig, amikor a befektetendő munka több lett, mint az öröm, amit a projekt megvalósítása hozott. 

Az AI pont ezt a hiányosságom egészíti ki. Olyan, mintha egy profi fejlesztő csapat dolgozna alattam, bármilyen programnyelven, bármilyen feladatra. Az én feladatom az, hogy maximálisan ki tudjam használni ezt a tudást és így ténylegesen megvalósítsam azt, amit elterveztem.

### Így váltam fejlesztővé
Eredeti végzettségem pszichológus, pár évig iskolapszichológusként dolgoztam. Már ekkor összeraktam magamnak PHP-ben egy oldalt, ami segített a szociometriai vizsgálatok adatbevitelében és kielemzésében. Sajnos a forráskódját egy CD-n tároltam, ami azóta elveszett. Akkor még nem volt GitHub, pedig nosztalgiából jó lenne látni a régi kódot.
Miután megszületett az első gyerekünk, beláttam, hogy közalkalmazottként pszichológiából nem fogunk tudni megélni. Ezért átváltottam a versenyszférába. Egy tréning cégnél dolgoztam évekig termékfejlesztőként, majd egy startupnál Scrum masterként. Ekkor találkoztam először igazi fejlesztőkkel, ekkor szerettem bele a Vim-be és éreztem, hogy a szoftverfejlesztés az, ami igazán érdekel. 

Innen kerültem jelenlegi munkahelyemre, egy nagy nemzetközi multihoz, annak minden jó és rossz tulajdonságával.  Kezdetben belső alkalmazások compliance előírásoknak történő megfelelése volt a feladatom. De ennél sokkal jobban érdekelt a működésük, ezért amint lehetőségem nyílt, átváltottam szoftvertesztelésre. 
Az automatikus e2e tesztek írásához elkezdtem Java-t tanulni és egyre jobban érdekelt maga a fejlesztés is. Ezért egy idő után már félig tesztelőként és félig fejlesztőként dolgoztam, majd végül csak fejlesztőként. Idővel pedig egyedüli Java fejlesztőként maratam a projekten, az én feladatom volt az alkalmazás frontend és backend részének működtetése, majd a cloud migráció, így egy csomó devopos feladatot is végeztem. 
Ahogy a legacy alkalmazás az életciklusának a végéhez közeledik, csatlakoztam az utódját fejlesztő csapathoz, ahol már modernebb technológiákat használunk, ekkor kezdtem frontenden Angulart tanulni. 

És ez volt az az időszak, amikor az AI elkezdett beszivárogni a szoftverfejlesztésbe. Először csak mint egy Vscode kódkiegészítő plugin, ami néha egész jó javaslatokat adott, de inkább csak mint nice to have volt jelen. 
Később amikor megjelent a Vscode-ba mélyen beépülő változat, ami képessé vált átlátni a projekt teljes kódbázisát és egyre komplexebb feladatokat elvégezni. Kezdetben csak a chat ablakban kérdeztem, és a válaszaiból amit helyesnek éreztem, azt átírtam a kódba. Később már kisebb feladatokat önállóan is átengedtem, mára pedig a tényleges implementáció nagyrészét ő végzi én pedig ellenőrzöm.
Amikor elkezdtem az automatikus teszteket fejleszteni, kb. fél év volt, mire először végig tudtuk verni az alkalmazáson, mindenféle xpath mágiákkal kellett alkalmazni a lokátoroknak, mert a kód minden konvenciót nélkülözött. Többen dolgoztunk a csapatban és később is, egy-egy test scenario kidolgozása hetekig tartó munka volt.
Ma pedig az AI egy délután létrehozta a komplett keretrendszert, megtervezte a minimális teszteket, és a böngészőből automatikusan rögzített kattintgatások step definitionjait egy promptra rakja át Gherkinbe. Számomra ez magic.

### Viszonyom az AI-hoz
Az AI hatalmas megkönnyebbülés és segítség nekem. 
Nálam gyorsabban, jobban kódol, fejben tud tartani olyan szempontokat és annyit, ami nekem eszembe sem jutna.
Ahogy Én tévedek és félreértek dolgokat, ő néha hallucinál. Ezzel rendben vagyok.
A végső felelős én vagyok azért, amit kiadok a kezemből. 
Így ha vakon megbízom az AI-ban, akkor az azt jelenti, hogy az implementációban bízom, de a végeredményről el kell tudjam biztosan dönteni, hogy az úgy működik-e, azt csinálja-e, amit szeretnék. 
Ebben a felállásban viszont végre arra tudok koncentrálni, amit igazán szeretek: alkotni. 

És számomra az alkotás folyamata a már meglévő dolgok során alakul, látom valami hogy működik és akkor jut eszembe, hogy mi mindent lehetne még változtatni. Nem előre tervezek, hanem a flow-val haladok.
A legjobb pillanatok, amikor bedobálom az ötleteket és az AI majdnem ugyanolyan sebességgel valósítja meg őket. Ezek a kreatív spike-ok. 
Utána viszont ugyanúgy elvégzem a házifeladatot, a szisztematikus ellenőrzést. Nem a kódnak, hanem annak, hogy a specifikáció mennyire fedi le pontosan az igényt és a megvalósított működés a specifikációt.

### A projektekről
Ezeket a projekteket hobbiból csinálom. Néha maga az alkotás öröme a cél, például a játékoknál, még ha nem is fejezem be őket, az idő, amit a fejlesztésükkel töltöttem, az volt maga a cél. Máskor viszont érdemben használom is őket, mint a Ma Megcsinálom! todo appot vagy a Json Explorert, vagy akár ezt az oldalt. 
A Féltékenység oldalt kifejezetten egy erről a témáról szóló előadásra készítettem a résztvevőknek, illetve mindenkinek, akit érint. Fantasztikus érzés volt 2 nap alatt a nulláról összerakni. Természetesen a tartalmi részhez kellett a sok év tapasztalat, hogy tudjam mire kérni az AI-t és ellenőrizni tudjam a válaszait, a technikai megvalósítást viszont teljes mértékben rábíztam.
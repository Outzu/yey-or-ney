import type { Artist, Genre } from "@/domain/types";

const a = (id: string, name: string, genres: Genre[], similar: string[] = []): Artist => ({
  id, name, genres, similar,
});
const invented = (id: string, name: string, genres: Genre[], similar: string[] = []): Artist => ({
  ...a(id, name, genres, similar), fictional: true,
});

export const ARTISTS: Artist[] = [
  // Manele
  a("florin-salam", "Florin Salam", ["manele"], ["nicolae-guta", "tzanca-uraganu"]),
  a("nicolae-guta", "Nicolae Guță", ["manele"], ["adrian-minune"]),
  a("adrian-minune", "Adrian Minune", ["manele"], ["florin-salam"]),
  a("tzanca-uraganu", "Tzancă Uraganu", ["manele"], ["babasha", "jador"]),
  a("babasha", "Babasha", ["manele", "pop"], ["jador"]),
  a("jador", "Jador", ["manele", "pop"], []),

  // Hip-hop și trap
  a("ian", "Ian", ["trap", "hiphop"], ["azteca", "yeat", "ken-carson"]),
  a("azteca", "Azteca", ["trap", "hiphop"], []),
  a("marko-glass", "Marko Glass", ["trap", "hiphop"], ["bvcovia", "ian"]),
  a("bvcovia", "Bvcovia", ["trap", "hiphop"], ["ian"]),
  a("grasu-xxl", "Grasu XXL", ["hiphop"], ["deliric"]),
  a("deliric", "Deliric", ["hiphop"], []),
  a("travis-scott", "Travis Scott", ["trap", "hiphop"], ["yeat", "swae-lee", "lil-uzi-vert", "trippie-redd"]),
  a("playboi-carti", "Playboi Carti", ["trap", "hiphop"], ["ken-carson", "yeat", "lil-uzi-vert"]),
  a("lil-uzi-vert", "Lil Uzi Vert", ["trap", "hiphop"], ["trippie-redd"]),
  a("yeat", "Yeat", ["trap", "hiphop"], ["ken-carson"]),
  a("swae-lee", "Swae Lee", ["hiphop", "trap"], []),
  a("trippie-redd", "Trippie Redd", ["trap", "hiphop"], []),
  a("ken-carson", "Ken Carson", ["trap", "hiphop"], []),
  a("joey-valence-brae", "Joey Valence & Brae", ["hiphop"], ["beastie-boys"]),
  a("beastie-boys", "Beastie Boys", ["hiphop", "rock"], []),

  // Electronic
  a("pitbull", "Pitbull", ["pop", "edm"], ["inna"]),
  a("inna", "INNA", ["pop", "edm"], []),
  a("dj-snake", "DJ Snake", ["edm"], ["martin-garrix"]),
  a("timmy-trumpet", "Timmy Trumpet", ["edm"], ["martin-garrix"]),
  a("alan-walker", "Alan Walker", ["edm", "pop"], ["martin-garrix"]),
  a("martin-garrix", "Martin Garrix", ["edm"], []),
  a("boris-brejcha", "Boris Brejcha", ["techno"], ["charlotte-de-witte"]),
  a("holy-priest", "Holy Priest", ["techno"], ["amelie-lens"]),
  a("yousuke-yukimatsu", "¥ØU$UK€ ¥UK1MAT$U", ["techno"], []),
  a("padre-guilherme", "Padre Guilherme", ["techno"], []),
  a("charlotte-de-witte", "Charlotte de Witte", ["techno"], ["amelie-lens"]),
  a("amelie-lens", "Amelie Lens", ["techno"], []),
  a("noisia", "Noisia", ["dnb"], ["pendulum"]),
  a("pendulum", "Pendulum", ["dnb", "rock"], []),
  a("subcarpati", "Subcarpați", ["folk", "hiphop"], []),

  // Pop, rock, indie
  a("limp-bizkit", "Limp Bizkit", ["metal", "rock"], ["linkin-park", "korn"]),
  a("linkin-park", "Linkin Park", ["rock", "metal"], ["korn"]),
  a("korn", "Korn", ["metal", "rock"], []),
  a("five-seconds-of-summer", "5 Seconds of Summer", ["pop", "rock"], []),
  a("sombr", "sombr", ["indie", "pop"], ["arctic-monkeys"]),
  a("arctic-monkeys", "Arctic Monkeys", ["indie", "rock"], ["fontaines-dc"]),
  a("fontaines-dc", "Fontaines D.C.", ["indie", "rock"], ["idles"]),
  a("idles", "IDLES", ["indie", "rock"], []),
  a("coma", "Coma", ["rock", "metal"], []),
  a("vita-de-vie", "Vița de Vie", ["rock"], ["coma"]),
  a("alternosfera", "Alternosfera", ["rock", "indie"], ["coma"]),
  a("robin-and-the-backstabbers", "Robin and the Backstabbers", ["indie"], ["alternosfera"]),

  // Metal
  a("slash-myles-kennedy", "Slash feat. Myles Kennedy & The Conspirators", ["rock"], ["guns-n-roses"]),
  a("guns-n-roses", "Guns N' Roses", ["rock"], []),
  a("metallica", "Metallica", ["metal", "rock"], ["overkill"]),
  a("jinjer", "Jinjer", ["metal"], ["korn"]),
  a("venom", "Venom", ["metal"], ["overkill"]),
  a("overkill", "Overkill", ["metal"], []),
  a("mgla", "Mgła", ["metal"], ["triptykon"]),
  a("therion", "Therion", ["metal"], []),
  a("six-feet-under", "Six Feet Under", ["metal"], []),
  a("lake-of-tears", "Lake of Tears", ["metal", "rock"], []),
  a("triptykon", "Triptykon", ["metal"], []),
  a("towards-the-sinister", "Towards the Sinister", ["metal"], []),

  // Jazz și soul
  a("kamasi-washington", "Kamasi Washington", ["jazz"], ["robert-glasper"]),
  a("marcus-miller", "Marcus Miller feat. Ms. Lisa Fischer", ["jazz", "soul"], ["robert-glasper"]),
  a("robert-glasper", "Robert Glasper", ["jazz", "soul", "hiphop"], []),
  a("erykah-badu", "Erykah Badu", ["soul", "jazz"], ["robert-glasper"]),

  // Inventați, doar pentru evenimentele demonstrative
  invented("nelu-subsol", "Nelu de la Subsol", ["manele"], ["florin-salam", "nicolae-guta"]),
  invented("crina-briliant", "Crina Briliant", ["manele", "pop"], ["babasha", "jador"]),
  invented("kabel-9", "Kabel 9", ["techno"], ["charlotte-de-witte", "amelie-lens"]),
  invented("ana-volt", "Ana Volt", ["techno", "house"], ["boris-brejcha"]),
  invented("disco-zacusca", "Disco Zacuscă", ["house"], []),
  invented("mc-covrig", "MC Covrig", ["hiphop"], ["deliric", "grasu-xxl"]),
  invented("blocul-47", "Blocul 47", ["trap", "hiphop"], ["ian", "azteca"]),
  invented("capsuni-pe-asfalt", "Căpșuni pe Asfalt", ["indie"], ["robin-and-the-backstabbers", "fontaines-dc"]),
  invented("tramvaiul-33", "Tramvaiul 33", ["indie", "rock"], ["alternosfera", "arctic-monkeys"]),
  invented("fier-beton", "Fier Beton", ["metal"], ["coma", "metallica"]),
  invented("trio-amurg", "Trio Amurg", ["jazz"], ["kamasi-washington"]),
  invented("lia-neon", "Lia Neon", ["pop", "edm"], ["inna"]),
];

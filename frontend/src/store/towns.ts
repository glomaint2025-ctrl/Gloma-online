import type { DISTRICTS } from "./districts";

/** Well-known towns by district, for suggestions while typing an address. Not a complete list: any other town can be typed. */
const BY_DISTRICT: Record<(typeof DISTRICTS)[number], string> = {
  Ampara: "Akkaraipattu, Ampara, Dehiattakandiya, Kalmunai, Nintavur, Pottuvil, Sainthamaruthu, Sammanthurai, Uhana",
  Anuradhapura: "Anuradhapura, Eppawala, Galenbindunuwewa, Horowpathana, Kebithigollewa, Kekirawa, Medawachchiya, Mihintale, Nochchiyagama, Talawa, Tambuttegama",
  Badulla: "Badulla, Bandarawela, Diyatalawa, Ella, Hali-Ela, Haputale, Mahiyanganaya, Passara, Welimada",
  Batticaloa: "Batticaloa, Eravur, Kaluwanchikudy, Kattankudy, Oddamavadi, Valaichchenai",
  Colombo: "Angoda, Athurugiriya, Avissawella, Battaramulla, Boralesgamuwa, Colombo 01, Colombo 02, Colombo 03, Colombo 04, Colombo 05, Colombo 06, Colombo 07, Colombo 08, Colombo 09, Colombo 10, Colombo 11, Colombo 12, Colombo 13, Colombo 14, Colombo 15, Dehiwala, Hanwella, Homagama, Kaduwela, Kesbewa, Kohuwala, Kolonnawa, Kottawa, Kotte, Maharagama, Malabe, Moratuwa, Mount Lavinia, Nugegoda, Padukka, Pannipitiya, Piliyandala, Rajagiriya, Ratmalana, Talawatugoda, Wellampitiya",
  Galle: "Ahangama, Ambalangoda, Baddegama, Balapitiya, Batapola, Bentota, Elpitiya, Galle, Habaraduwa, Hikkaduwa, Karapitiya, Neluwa, Udugama, Unawatuna",
  Gampaha: "Biyagama, Delgoda, Divulapitiya, Dompe, Ganemulla, Gampaha, Ja-Ela, Kadawatha, Kandana, Katunayake, Kelaniya, Kiribathgoda, Kirindiwela, Mahara, Minuwangoda, Mirigama, Negombo, Nittambuwa, Pugoda, Ragama, Seeduwa, Veyangoda, Wattala, Yakkala",
  Hambantota: "Ambalantota, Angunakolapelessa, Beliatta, Hambantota, Sooriyawewa, Tangalle, Tissamaharama, Walasmulla, Weeraketiya",
  Jaffna: "Chavakachcheri, Chunnakam, Jaffna, Kopay, Manipay, Nallur, Point Pedro, Velanai",
  Kalutara: "Agalawatta, Aluthgama, Bandaragama, Beruwala, Bulathsinhala, Horana, Ingiriya, Kalutara, Matugama, Panadura, Wadduwa",
  Kandy: "Akurana, Digana, Galagedara, Gampola, Gelioya, Kadugannawa, Kandy, Katugastota, Kundasale, Nawalapitiya, Peradeniya, Pilimathalawa, Teldeniya, Wattegama",
  Kegalle: "Aranayaka, Dehiowita, Deraniyagala, Galigamuwa, Kegalle, Mawanella, Rambukkana, Ruwanwella, Warakapola, Yatiyantota",
  Kilinochchi: "Kilinochchi, Pallai, Paranthan",
  Kurunegala: "Alawwa, Bingiriya, Galgamuwa, Giriulla, Hettipola, Ibbagamuwa, Kuliyapitiya, Kurunegala, Maho, Mawathagama, Narammala, Nikaweratiya, Pannala, Polgahawela, Wariyapola",
  Mannar: "Madhu, Mannar, Murunkan, Talaimannar",
  Matale: "Dambulla, Galewela, Matale, Naula, Rattota, Sigiriya, Ukuwela",
  Matara: "Akuressa, Deniyaya, Devinuwara, Dikwella, Hakmana, Kamburupitiya, Matara, Morawaka, Weligama",
  Monaragala: "Bibile, Buttala, Kataragama, Monaragala, Siyambalanduwa, Wellawaya",
  Mullaitivu: "Mankulam, Mullaitivu, Oddusuddan, Puthukkudiyiruppu",
  "Nuwara Eliya": "Ginigathhena, Hatton, Kotagala, Maskeliya, Nanu Oya, Nuwara Eliya, Ragala, Talawakele, Walapane",
  Polonnaruwa: "Bakamuna, Hingurakgoda, Kaduruwela, Medirigiriya, Polonnaruwa, Welikanda",
  Puttalam: "Anamaduwa, Chilaw, Dankotuwa, Kalpitiya, Madampe, Marawila, Nattandiya, Puttalam, Wennappuwa",
  Ratnapura: "Balangoda, Eheliyagoda, Embilipitiya, Godakawela, Kahawatta, Kalawana, Kuruwita, Pelmadulla, Rakwana, Ratnapura",
  Trincomalee: "Kantale, Kinniya, Mutur, Nilaveli, Trincomalee",
  Vavuniya: "Cheddikulam, Nedunkeni, Vavuniya",
};

export const TOWNS = Object.entries(BY_DISTRICT).flatMap(([district, names]) => names.split(", ").map((town) => ({ town, district })));

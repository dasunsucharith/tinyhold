// Who you are. A nation brings a homeland, a flag, town and people's names, dress, buildings and great works.
// Sri Lanka is worked out in full; the others use the building style and dress of their land.
import { ROLES } from './ages.js';
const w = (s) => s.split(' ');
export const NATIONS = {
  lanka: { name: 'Sri Lanka', land: 'lanka', wild: ['jungle'], blurb: 'Palm coast, rice terraces and misty tea hills. White stupas, clay-tiled homes and the rock palace.',
    towns: ['Anuradhapura', 'Polonnaruwa', 'Kandy', 'Galle', 'Jaffna', 'Kurunegala', 'Matara', 'Trincomalee', 'Ratnapura', 'Dambulla', 'Badulla', 'Batticaloa', 'Yapahuwa', 'Tissamaharama', 'Ella', 'Negombo'],
    her: w('Kavya Dilini Nala Amaya Sanduni Malini Kumari Chathurika Nadeesha Sewwandi Ishara Tharushi Anula Vihara Lakshmi Meena Fathima Hiruni Samadhi Rasika'), him: w('Nuwan Kasun Amal Dutu Gemunu Parakrama Nimal Sunil Ruwan Tharindu Lahiru Chamara Kavan Arjuna Murugan Selvan Imran Saman Pasindu Sahan'),
    kin: w('Perera Silva Fernando Bandara Dissanayake Herath Jayasuriya Gunawardena Ekanayake Wijesinghe Rathnayake Senanayake Sivakumar Nadarajah Marikkar Weerasinghe'), skin: [2, 3, 3, 3, 4, 4], hair: [0, 0, 0, 1] },
  england: { name: 'England', land: 'temperate', wild: ['plains', 'meadow', 'forest', 'lavender'], blurb: 'Green river meadows, timber houses and brick towns.', towns: w('Winchester York Bath Lincoln Durham Oxford Ely Norwich Exeter Ludlow Warwick Whitby'), her: w('Edith Alice Rose Emma Matilda Grace Mabel Clara Priya Amara'), him: w('Edwin Alfred Hugh Thomas Walter Arthur Harold George Rajan Kofi'), kin: w('Ashby Carter Fletcher Marlow Thatcher Whitlock Hartley Wells Mercer Cooper'), skin: [0, 0, 1, 1, 0, 3], hair: [0, 1, 2, 3, 4, 5] },
  norway: { name: 'Norway', land: 'cold', wild: ['snow', 'maple'], blurb: 'Snowy pines, warm halls and long winter nights.', towns: w('Bergen Tromso Alta Voss Kongsberg Molde Narvik Hamar Roros Bodo Larvik Stavanger'), her: w('Ingrid Astrid Sigrid Solveig Freya Liv Ragna Marit Tove Eira'), him: w('Olav Leif Sten Magnus Harald Erik Sverre Nils Torvald Bjorn'), kin: w('Haugen Berge Lund Dahl Strand Solberg Moen Vik Fjeld Aas'), skin: [0, 0, 0, 1, 1], hair: [2, 3, 4, 4, 5, 1] },
  egypt: { name: 'Egypt', land: 'dry', wild: ['desert', 'badlands'], blurb: 'A desert oasis with mud-brick walls, date palms and domes.', towns: w('Memphis Thebes Siwa Aswan Luxor Edfu Faiyum Tanis Abydos Rosetta Dakhla Kharga'), her: w('Nefret Merit Amina Laila Zahra Salma Noor Dalia Hana Yasmin'), him: w('Khufu Ramses Hassan Omar Karim Youssef Tariq Amir Nabil Sami'), kin: w('Mansour Farouk Saleh Nasser Haddad Aziz Shafik Zaki Fahmy Helmy'), skin: [1, 2, 2, 3, 3, 4], hair: [0, 0, 1] },
  kenya: { name: 'Kenya', land: 'savanna', wild: ['savanna'], blurb: 'Golden savanna, round houses and long rains.', towns: w('Nairobi Lamu Kisumu Nakuru Malindi Kitale Nyeri Embu Meru Garissa Voi Isiolo'), her: w('Wanjiru Achieng Nala Zuri Makena Njeri Akinyi Chebet Halima Wambui'), him: w('Kamau Otieno Kiprono Mwangi Juma Barasa Kibet Omondi Baraka Mutua'), kin: w('Kariuki Odhiambo Koech Njoroge Wekesa Mutiso Kimani Cheruiyot Owino Maina'), skin: [4, 4, 5, 5, 3], hair: [0, 0, 0, 1] },
  brazil: { name: 'Brazil', land: 'tropical', wild: ['jungle'], blurb: 'Rainforest homes on stilts, bright paint and macaws.', towns: w('Manaus Belem Olinda Paraty Salvador Recife Santos Natal Tefe Obidos Cuiaba Ilheus'), her: w('Iara Luana Beatriz Marina Jacira Rosa Camila Helena Moema Bruna'), him: w('Caio Tiago Rafael Ubirajara Joao Pedro Davi Raoni Bento Lucas'), kin: w('Souza Costa Oliveira Ribeiro Almeida Santos Moreira Barros Lima Rocha'), skin: [1, 2, 3, 4, 5, 2, 3], hair: [0, 0, 1, 1, 2] },
  japan: { name: 'Japan', land: 'east', wild: ['bamboo', 'cherry'], blurb: 'Bamboo hills, cherry groves and sweeping blue roofs.', towns: w('Nara Kyoto Kamakura Nikko Kanazawa Hagi Uji Sakai Matsue Himeji Takayama Beppu'), her: w('Hana Yuki Aiko Sakura Emi Haruka Kiyo Midori Sayuri Ren'), him: w('Haru Kenji Takeshi Daichi Ryo Shin Hiro Kaito Jiro Makoto'), kin: w('Sato Mori Tanaka Ishida Yamada Fujita Hayashi Kato Okada Ueda'), skin: [0, 1, 1, 1], hair: [0, 0, 0, 1] },
};
export const landOfNation = (n) => NATIONS[n]?.land;
// Which nation settles a piece of land: one that belongs there and that nobody else has claimed.
export const nationFor = (biome, taken, q) => { const L = Object.keys(NATIONS).filter((k) => NATIONS[k].wild.includes(biome) && !taken.includes(k)); return L.length ? L[Math.floor(q * L.length)] : undefined; };

// Buildings and great works that carry a name of their own.
const LANKA = {
  home: ['Cadjan hut', 'Wattle house', 'Wattle house', 'Clay-tiled house', 'Verandah house', 'Walauwa', 'Garden house', '', ''],
  store: ['Food store', 'Atuwa', 'Atuwa', 'Rice barn', 'Rice barn', 'Tea store', 'Cold store', '', ''],
  farm: ['First field', 'Paddy field', 'Paddy field', 'Paddy field', 'Paddy field', 'Paddy field', 'Paddy field', '', ''],
  learn: ['', 'Hermitage', 'Pirivena', 'Pirivena', 'Pirivena', 'Temple school', 'Temple school', 'Temple university', 'Mind garden'],
  hall: ['Elders\' lodge', 'Chief\'s house', 'Council house', 'Audience hall', 'Audience hall', 'Great walauwa', 'Town hall', '', ''],
  park: ['', '', 'Bo tree terrace', 'Bo tree terrace', 'Bo tree terrace', 'Bo tree terrace', 'Bo tree terrace', 'Bo tree terrace', 'Bo tree terrace'],
  clinic: ['', '', 'Healing house', 'Healing house', 'Ayurveda house', 'Hospital', 'Hospital', '', ''],
  trade: ['', '', 'Bazaar stalls', 'Pola market', 'Spice exchange', 'Arcade', 'Department store', '', ''],
  wonder: ['Rock Shelter', 'Stone Tombs', 'Sky Rock Palace', 'Golden Stupa', 'Lakeside Temple', 'Clock Lighthouse', 'Nine Arch Bridge', 'Lotus Tower', 'Lotus of Light'],
};
// What a ruler's house is called: first, in the classical age, in the middle ages, and after.
const COURT = { lanka: ['Royal hall', 'Citadel palace', 'Kandyan palace', 'Hill palace'], temperate: ['Royal hall', 'Pillared palace', 'Castle', 'Brick palace'], cold: ['King\'s longhall', 'King\'s longhall', 'Great hall', 'Fortress palace'], dry: ['Pharaoh\'s house', 'Pylon palace', 'Citadel', 'Domed palace'], savanna: ['Royal enclosure', 'Royal enclosure', 'Great enclosure', 'Coral palace'], tropical: ['Great house', 'Great house', 'Great house', 'Summer palace'], east: ['Wooden palace', 'Palace of the red gate', 'Tower castle', 'Tower castle'] };
export const labelOf = (role, age, land) => (role === 'court' && COURT[land]?.[Math.max(0, Math.min(3, age - 1))]) || (land === 'lanka' && LANKA[role]?.[age]) || ROLES[role].label[age];

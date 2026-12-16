import type { Language } from '../types/landAcquisition';

/**
 * Deterministic, offline Trilingual Translator & Transliterator (Sinhala / Tamil / English)
 * tailored for Sri Lankan Land Acquisition & Divisional Secretariat records.
 *
 * Strategy:
 * 1. Apply longest-match domain/administrative dictionary replacements first
 *    (offices, districts, agencies, legal/land terms, extents, road types, titles).
 * 2. Convert remaining Sinhala-script words (person names, village names, land names, addresses)
 *    phonetically into Tamil script or capitalized Romanized English.
 */

interface PhraseEntry {
  si: string;
  ta: string;
  en: string;
  /** Optional whole-token or boundary flag: if true, avoid replacing inside longer proper nouns unless standalone/delimited */
  standalone?: boolean;
}

const DOMAIN_PHRASES: PhraseEntry[] = [
  // Multi-word titles, offices & provinces
  { si: 'ඉඩම් හා පාර්ලිමේන්තු ප්‍රතිසංස්කරණ අමාත්‍යාංශය', ta: 'காணி மற்றும் பாராளுமன்ற மறுசீரமைப்பு அமைச்சு', en: 'Ministry of Lands and Parliamentary Reforms' },
  { si: 'කෘෂිකර්ම, පශු සම්පත්, ඉඩම් සහ වාරිමාර්ග අමාත්‍යාංශය', ta: 'விவசாய, கால்நடை, காணி மற்றும் நீர்ப்பாசன அமைச்சு', en: 'Ministry of Agriculture, Livestock, Lands and Irrigation' },
  { si: 'ඉඩම් අත්කර ගැනීමේ සමාලෝචන මණ්ඩලය', ta: 'காணி சுவீகரிப்பு மீளாய்வுச் சபை', en: 'Land Acquisition Board of Review' },
  { si: 'ඉඩම් මහ ලේකම් කාර්යාලය', ta: 'காணிப் பெருந்தலைமைச் செயலகம்', en: 'Land Secretariat' },
  { si: 'සහකාර ප්‍රාදේශීය ලේකම් කාර්යාලය', ta: 'உதவிப் பிரதேச செயலகம்', en: 'Assistant Divisional Secretariat' },
  { si: 'සහකාර ප්‍රාදේශීය ලේකම්', ta: 'உதவிப் பிரதேச செயலாளர்', en: 'Assistant Divisional Secretary' },
  { si: 'ප්‍රාදේශීය ලේකම් කාර්යාලය', ta: 'பிரதேச செயலகம்', en: 'Divisional Secretariat' },
  { si: 'ප්‍රාදේශීය ලේකම් කොට්ඨාසය', ta: 'பிரதேச செயலாளர் பிரிவு', en: 'Divisional Secretary Division' },
  { si: 'ප්‍රාදේශීය ලේකම් කොට්ඨාශය', ta: 'பிரதேச செயலாளர் பிரிவு', en: 'Divisional Secretary Division' },
  { si: 'ප්‍රාදේශීය ලේකම්', ta: 'பிரதேச செயலாளர்', en: 'Divisional Secretary' },
  { si: 'ඉඩම් අත්පත් කර ගැනීමේ නිලධාරි', ta: 'காணி சுவீகரிப்பு அலுவலர்', en: 'Land Acquiring Officer' },
  { si: 'ඉඩම් අත්කර ගැනීමේ නිලධාරි', ta: 'காணி சுவீகரிப்பு அலுவலர்', en: 'Land Acquiring Officer' },
  { si: 'අත්කර ගැනීමේ නිලධාරි', ta: 'காணி சுவீகரிப்பு அலுவலர்', en: 'Acquiring Officer' },
  { si: 'දිස්ත්‍රික් ලේකම් කාර්යාලය', ta: 'மாவட்ட செயலகம்', en: 'District Secretariat' },
  { si: 'දිස්ත්‍රික් ඉඩම් රෙජිස්ට්‍රාර්', ta: 'மாவட்ட காணிப் பதிவாளர்', en: 'District Land Registrar' },
  { si: 'ජ්‍යෙෂ්ඨ මිනින්දෝරු අධිකාරී', ta: 'சிரேஷ்ட நில அளவை அத்தியட்சகர்', en: 'Senior Superintendent of Surveys' },
  { si: 'ජ්‍යෙෂ්ඨ මිනින්දෝරු අධිකාරි', ta: 'சிரேஷ்ட நில அளவை அத்தியட்சகர்', en: 'Senior Superintendent of Surveys' },
  { si: 'මැනුම් අධිකාරී', ta: 'நில அளவை அத்தியட்சகர்', en: 'Superintendent of Surveys' },
  { si: 'මැනුම් අධිකාරි', ta: 'நில அளவை அத்தியட்சகர்', en: 'Superintendent of Surveys' },
  { si: 'මිනින්දෝරු දෙපාර්තමේන්තුව', ta: 'நில அளவைத் திணைக்களம்', en: 'Survey Department' },
  { si: 'තක්සේරු දෙපාර්තමේන්තුව', ta: 'மதிப்பீட்டுத் திணைக்களம்', en: 'Department of Valuation' },
  { si: 'දිසා අධිකරණය', ta: 'மாவட்ட நீதிமன்றம்', en: 'District Court' },
  { si: 'ග්‍රාම නිලධාරී වසම', ta: 'கிராம சேவையாளர் பிரிவு', en: 'Grama Niladhari Division' },
  { si: 'ග්‍රාම නිලධාරි වසම', ta: 'கிராம சேவையாளர் பிரிவு', en: 'Grama Niladhari Division' },
  { si: 'ග්‍රාම නිලධාරී', ta: 'கிராம சேவையாளர்', en: 'Grama Niladhari' },
  { si: 'ග්‍රාම නිලධාරි', ta: 'கிராம சேவையாளர்', en: 'Grama Niladhari' },

  // Divisions / Places
  { si: 'මාතර කඩවත්සතර', ta: 'மாத்தறை கடவத் சதர', en: 'Matara Four Gravets' },
  { si: 'කඩවත්සතර', ta: 'கடவத் சதர', en: 'Four Gravets' },
  { si: 'දකුණු පළාත', ta: 'தென் மாகாணம்', en: 'Southern Province' },
  { si: 'බස්නාහිර පළාත', ta: 'மேல் மாகாணம்', en: 'Western Province' },
  { si: 'මධ්‍යම පළාත', ta: 'மத்திய மாகாணம்', en: 'Central Province' },
  { si: 'සබරගමුව පළාත', ta: 'சபரகமுவ மாகாணம்', en: 'Sabaragamuwa Province' },
  { si: 'වයඹ පළාත', ta: 'வடமேல் மாகாணம்', en: 'North Western Province' },
  { si: 'ඌව පළාත', ta: 'ஊவா மாகாணம்', en: 'Uva Province' },
  { si: 'උතුරු මැද පළාත', ta: 'வடமத்திய மாகாணம்', en: 'North Central Province' },
  { si: 'නැගෙනහිර පළාත', ta: 'கிழக்கு மாகாணம்', en: 'Eastern Province' },
  { si: 'උතුරු පළාත', ta: 'வட மாகாணம்', en: 'Northern Province' },
  { si: 'මාතර දිස්ත්‍රික්කය', ta: 'மாத்தறை மாவட்டம்', en: 'Matara District' },
  { si: 'මාතර', ta: 'மாத்தறை', en: 'Matara' },
  { si: 'තිහගොඩ', ta: 'திககொட', en: 'Thihagoda' },
  { si: 'වැලිගම', ta: 'வெலிகம', en: 'Weligama' },
  { si: 'දික්වැල්ල', ta: 'தெவிநுவர / திக்வெல்ல', en: 'Dikwella' },
  { si: 'දෙවිනුවර', ta: 'தெவிநுவர', en: 'Devinuwara' },
  { si: 'හක්මන', ta: 'ஹக்மன', en: 'Hakmana' },
  { si: 'අකුරැස්ස', ta: 'அக்குரஸ்ஸ', en: 'Akuressa' },
  { si: 'ගාල්ල', ta: 'காலி', en: 'Galle' },
  { si: 'හම්බන්තොට', ta: 'அம்பாந்தோட்டை', en: 'Hambantota' },
  { si: 'කොළඹ', ta: 'கொழும்பு', en: 'Colombo' },
  { si: 'බත්තරමුල්ල', ta: 'பத்தரமுல்லை', en: 'Battaramulla' },
  { si: 'මිහිකත මැඳුර', ta: 'மிகிகத மெதுர', en: 'Mihikatha Medura' },
  { si: 'රජමල්වත්ත පාර', ta: 'ரஜமல்வத்தை வீதி', en: 'Rajamalwatta Road' },
  { si: 'රජමල්වත්ත පටුමග', ta: 'ரஜமல்வத்தை ஒழுங்கை', en: 'Rajamalwatta Lane' },

  // Major State Agencies
  { si: 'මාර්ග සංවර්ධන අධිකාරිය', ta: 'வீதி அபிவிருத்தி அதிகாரசபை', en: 'Road Development Authority' },
  { si: 'නාගරික සංවර්ධන අධිකාරිය', ta: 'நகர அபிவிருத்தி அதிகாரசபை', en: 'Urban Development Authority' },
  { si: 'ජාතික ජල සම්පාදන හා ජලාපවහන මණ්ඩලය', ta: 'தேசிய நீர் வழங்கல் மற்றும் வடிகாலமைப்புச் சபை', en: 'National Water Supply and Drainage Board' },
  { si: 'ලංකා විදුලිබල මණ්ඩලය', ta: 'இலங்கை மின்சார சபை', en: 'Ceylon Electricity Board' },
  { si: 'වාරිමාර්ග දෙපාර්තමේන්තුව', ta: 'நீர்ப்பாசனத் திணைக்களம்', en: 'Department of Irrigation' },
  { si: 'පළාත් මාර්ග සංවර්ධන අධිකාරිය', ta: 'மாகாண வீதி அபிவிருத்தி அதிகாரசபை', en: 'Provincial Road Development Authority' },
  { si: 'දුම්රිය දෙපාර්තමේන්තුව', ta: 'புகையிரத திணைக்களம்', en: 'Department of Railways' },
  { si: 'ශ්‍රී ලංකා ඉඩම් ගොඩකිරීමේ හා සංවර්ධනය කිරීමේ සංස්ථාව', ta: 'இலங்கை காணி மீட்பு மற்றும் அபிவிருத்திக் கூட்டுத்தாபனம்', en: 'Sri Lanka Land Development Corporation' },
  { si: 'මහ නගර සභාව', ta: 'மாநகர சபை', en: 'Municipal Council' },
  { si: 'නගර සභාව', ta: 'நகர சபை', en: 'Urban Council' },
  { si: 'ප්‍රාදේශීය සභාව', ta: 'பிரதேச சபை', en: 'Pradeshiya Sabha' },
  { si: 'අමාත්‍යාංශය', ta: 'அமைச்சு', en: 'Ministry' },
  { si: 'දෙපාර්තමේන්තුව', ta: 'திணைக்களம்', en: 'Department' },
  { si: 'අධිකාරිය', ta: 'அதிகாரசபை', en: 'Authority' },
  { si: 'මණ්ඩලය', ta: 'சபை', en: 'Board' },
  { si: 'සංස්ථාව', ta: 'கூட்டுத்தாபனம்', en: 'Corporation' },

  // Common Project Purposes & Land Descriptions
  { si: 'මාර්ගය පුළුල් කිරීම සහ සංවර්ධනය', ta: 'வீதி அகலிப்பு மற்றும் அபிவிருத்தி', en: 'Road Widening and Development' },
  { si: 'මාර්ගය පුළුල් කිරීම', ta: 'வீதி அகலிப்பு', en: 'Road Widening' },
  { si: 'සංවර්ධන ව්‍යාපෘතිය', ta: 'அபிவிருத்தித் திட்டம்', en: 'Development Project' },
  { si: 'ජල සම්පාදන ව්‍යාපෘතිය', ta: 'நீர் வழங்கல் திட்டம்', en: 'Water Supply Project' },
  { si: 'දක්ෂිණ අධිවේගී මාර්ගය', ta: 'தெற்கு அதிவேக நெடுஞ்சாலை', en: 'Southern Expressway' },
  { si: 'අධිවේගී මාර්ගය', ta: 'அதிவேக நெடுஞ்சாலை', en: 'Expressway' },
  { si: 'ප්‍රධාන මාර්ගය', ta: 'பிரதான வீதி', en: 'Main Road' },
  { si: 'වැලි පාර', ta: 'மண் வீதி', en: 'Gravel Road' },
  { si: 'අතුරු පාර', ta: 'கிளை வீதி', en: 'By-Road' },
  { si: 'දුම්රිය මාර්ගය', ta: 'புகையிரதப் பாதை', en: 'Railway Line' },
  { si: 'ව්‍යාපෘතිය', ta: 'திட்டம்', en: 'Project' },
  { si: 'ඉදිකිරීම', ta: 'நிர்மாணம்', en: 'Construction' },
  { si: 'පුළුල් කිරීම', ta: 'அகலிப்பு', en: 'Widening' },
  { si: 'සංවර්ධනය', ta: 'அபிவிருத்தி', en: 'Development' },
  { si: 'ඉතිරි කොටස', ta: 'எஞ்சிய பகுதி', en: 'Remaining Portion' },
  { si: 'රජයේ ඉඩම', ta: 'அரச காணி', en: 'State Land' },
  { si: 'කැබලි අංකය', ta: 'துண்டு இல.', en: 'Lot No.' },
  { si: 'කැබලි අංක', ta: 'துண்டு இல.', en: 'Lot No.' },
  { si: 'නමැති ඉඩම', ta: 'எனும் காணி', en: 'Land called' },
  { si: 'නැමති ඉඩම', ta: 'எனும் காணி', en: 'Land called' },
  { si: 'මූ.පි.මාර', ta: 'ஆ.வ.மா.', en: 'P.P.Mar' },
  { si: 'මූ.පි.', ta: 'ஆ.வ.', en: 'P.P.' },

  // Units & Boundaries
  { si: 'හෙක්ටයාර්', ta: 'ஹெக்டேயர்', en: 'Hectares', standalone: true },
  { si: 'හෙක්ටයාර', ta: 'ஹெக்டேயர்', en: 'Hectares', standalone: true },
  { si: 'හෙක්.', ta: 'ஹெக்.', en: 'Ha', standalone: true },
  { si: 'අක්කර', ta: 'ஏக்கர்', en: 'Acres', standalone: true },
  { si: 'රූඩ්', ta: 'ரூட்', en: 'Roods', standalone: true },
  { si: 'පර්චස්', ta: 'பேர்ச்சஸ்', en: 'Perches', standalone: true },
  { si: 'පර්.', ta: 'பே.', en: 'P.', standalone: true },
  { si: 'මාවත', ta: 'மாவத்தை', en: 'Mawatha', standalone: true },
  { si: 'පටුමග', ta: 'ஒழுங்கை', en: 'Lane', standalone: true },
  { si: 'වීදිය', ta: 'வீதி', en: 'Street', standalone: true },
  { si: 'පාර', ta: 'வீதி', en: 'Road', standalone: true },
  { si: 'මාර්ගය', ta: 'வீதி', en: 'Road', standalone: true },
  { si: 'ඇළ', ta: 'கால்வாய்', en: 'Canal', standalone: true },
  { si: 'ගඟ', ta: 'ஆறு', en: 'River', standalone: true },
  { si: 'පාලම', ta: 'பாலம்', en: 'Bridge', standalone: true },
  { si: 'පාසල', ta: 'பாடசாலை', en: 'School', standalone: true },
  { si: 'රෝහල', ta: 'வைத்தியசாலை', en: 'Hospital', standalone: true },
  { si: 'විහාරය', ta: 'விகாரை', en: 'Temple', standalone: true },
  { si: 'විහාරස්ථානය', ta: 'விகாரை', en: 'Temple', standalone: true },
  { si: 'වැව', ta: 'குளம்', en: 'Tank', standalone: true },
  { si: 'මුහුද', ta: 'கடல்', en: 'Sea', standalone: true },
  { si: 'අංක', ta: 'இல.', en: 'No.', standalone: true },
  { si: 'ගම', ta: 'கிராமம்', en: 'Village', standalone: true },
  { si: 'වසම', ta: 'பிரிவு', en: 'Division', standalone: true },
  { si: 'ඉඩම', ta: 'காணி', en: 'Land', standalone: true },
  { si: 'කොටස', ta: 'பகுதி', en: 'Portion', standalone: true },
  { si: 'සහ', ta: 'மற்றும்', en: 'and', standalone: true },
  { si: 'හා', ta: 'மற்றும்', en: 'and', standalone: true },
  { si: 'හිමිකරු', ta: 'உரிமையாளர்', en: 'Owner', standalone: true },
  { si: 'වත්මන් හිමිකරු', ta: 'தற்போதைய உரிமையாளர்', en: 'Current Owner', standalone: true },
  { si: 'මියගිය', ta: 'காலமான', en: 'Deceased', standalone: true },
  { si: 'දිස්ත්‍රික්කය', ta: 'மாவட்டம்', en: 'District', standalone: true },
  { si: 'පළාත', ta: 'மாகாணம்', en: 'Province', standalone: true },
  { si: 'පිටපත්', ta: 'பிரதிகள்', en: 'Copies to', standalone: true },
  { si: 'විශේෂ සටහන්', ta: 'விசேட குறிப்புகள்', en: 'Special Notes' },
  { si: 'විශේෂ සටහන', ta: 'விசேட குறிப்பு', en: 'Special Note' },
  { si: 'සටහන', ta: 'குறிப்பு', en: 'Note', standalone: true },
  { si: 'ගොනු පිටපත', ta: 'கோப்பு பிரதி', en: 'File Copy' },
  { si: 'දැනගැනීම පිණිස', ta: 'தகவலுக்காக', en: 'For information' },
  { si: 'ඉදිරි කටයුතු සඳහා', ta: 'மேல் நடவடிக்கைக்காக', en: 'For necessary action' },
];

// English -> Sinhala/Tamil reverse lookup for projects/offices entered in English
const EN_TO_LOCAL: Array<{ en: RegExp; si: string; ta: string }> = [
  { en: /\bDivisional\s+Secretariat\b/gi, si: 'ප්‍රාදේශීය ලේකම් කාර්යාලය', ta: 'பிரதேச செயலகம்' },
  { en: /\bAssistant\s+Divisional\s+Secretary\b/gi, si: 'සහකාර ප්‍රාදේශීය ලේකම්', ta: 'உதவிப் பிரதேச செயலாளர்' },
  { en: /\bDivisional\s+Secretary\b/gi, si: 'ප්‍රාදේශීය ලේකම්', ta: 'பிரதேச செயலாளர்' },
  { en: /\bRoad\s+Development\s+Authority\b/gi, si: 'මාර්ග සංවර්ධන අධිකාරිය', ta: 'வீதி அபிவிருத்தி அதிகாரசபை' },
  { en: /\bUrban\s+Development\s+Authority\b/gi, si: 'නාගරික සංවර්ධන අධිකාරිය', ta: 'நகர அபிவிருத்தி அதிகாரசபை' },
  { en: /\bWater\s+Supply\b/gi, si: 'ජල සම්පාදන', ta: 'நீர் வழங்கல்' },
  { en: /\bRoad\s+Widening\b/gi, si: 'මාර්ගය පුළුල් කිරීම', ta: 'வீதி அகலிப்பு' },
  { en: /\bDevelopment\s+Project\b/gi, si: 'සංවර්ධන ව්‍යාපෘතිය', ta: 'அபிவிருத்தித் திட்டம்' },
  { en: /\bSouthern\s+Province\b/gi, si: 'දකුණු පළාත', ta: 'தென் மாகாணம்' },
  { en: /\bMatara\b/gi, si: 'මාතර', ta: 'மாத்தறை' },
  { en: /\bThihagoda\b/gi, si: 'තිහගොඩ', ta: 'திககொட' },
  { en: /\bWeligama\b/gi, si: 'වැලිගම', ta: 'வெலிகம' },
  { en: /\bGalle\b/gi, si: 'ගාල්ල', ta: 'காலி' },
  { en: /\bHectares?\b/gi, si: 'හෙක්ටයාර්', ta: 'ஹெக்டேயர்' },
  { en: /\bPerches?\b/gi, si: 'පර්චස්', ta: 'பேர்ச்சஸ்' },
  { en: /\bAcres?\b/gi, si: 'අක්කර', ta: 'ஏக்கர்' },
  { en: /\bRoods?\b/gi, si: 'රූඩ්', ta: 'ரூட்' },
];

// Sinhala Unicode Consonants -> { en, ta }
const SI_CONSONANTS: Record<string, { en: string; ta: string }> = {
  'ක': { en: 'k', ta: 'க' },
  'ඛ': { en: 'kh', ta: 'க' },
  'ග': { en: 'g', ta: 'க' },
  'ඝ': { en: 'gh', ta: 'க' },
  'ඞ': { en: 'ng', ta: 'ங' },
  'ඟ': { en: 'ng', ta: 'ங்க' },
  'ච': { en: 'ch', ta: 'ச' },
  'ඡ': { en: 'ch', ta: 'ச' },
  'ජ': { en: 'j', ta: 'ஜ' },
  'ඣ': { en: 'jh', ta: 'ஜ' },
  'ඤ': { en: 'gn', ta: 'ஞ' },
  'ඥ': { en: 'gn', ta: 'ஞ' },
  'ඦ': { en: 'nj', ta: 'ஞ்ச' },
  'ට': { en: 't', ta: 'ட' },
  'ඨ': { en: 'th', ta: 'ட' },
  'ඩ': { en: 'd', ta: 'ட' },
  'ඪ': { en: 'dh', ta: 'ட' },
  'ණ': { en: 'n', ta: 'ண' },
  'ඬ': { en: 'nd', ta: 'ண்ட' },
  'ත': { en: 'th', ta: 'த' },
  'ථ': { en: 'th', ta: 'த' },
  'ද': { en: 'd', ta: 'த' },
  'ධ': { en: 'dh', ta: 'த' },
  'න': { en: 'n', ta: 'ந' },
  'ඳ': { en: 'nd', ta: 'ந்த' },
  'ප': { en: 'p', ta: 'ப' },
  'ඵ': { en: 'ph', ta: 'ப' },
  'බ': { en: 'b', ta: 'ப' },
  'භ': { en: 'bh', ta: 'ப' },
  'ම': { en: 'm', ta: 'ம' },
  'ඹ': { en: 'mb', ta: 'ம்ப' },
  'ය': { en: 'y', ta: 'ய' },
  'ර': { en: 'r', ta: 'ர' },
  'ල': { en: 'l', ta: 'ல' },
  'ව': { en: 'w', ta: 'வ' },
  'ශ': { en: 'sh', ta: 'ச' },
  'ෂ': { en: 'sh', ta: 'ஷ' },
  'ස': { en: 's', ta: 'ஸ' },
  'හ': { en: 'h', ta: 'ஹ' },
  'ළ': { en: 'l', ta: 'ள' },
  'ෆ': { en: 'f', ta: 'ப' },
};

// Sinhala Standalone Vowels -> { en, ta }
const SI_VOWELS: Record<string, { en: string; ta: string }> = {
  'අ': { en: 'a', ta: 'அ' },
  'ආ': { en: 'aa', ta: 'ஆ' },
  'ඇ': { en: 'a', ta: 'அ' },
  'ඈ': { en: 'ae', ta: 'ஆ' },
  'ඉ': { en: 'i', ta: 'இ' },
  'ඊ': { en: 'ee', ta: 'ஈ' },
  'උ': { en: 'u', ta: 'உ' },
  'ඌ': { en: 'oo', ta: 'ஊ' },
  'ඍ': { en: 'ri', ta: 'ரி' },
  'ඎ': { en: 'ri', ta: 'ரீ' },
  'එ': { en: 'e', ta: 'எ' },
  'ඒ': { en: 'e', ta: 'ஏ' },
  'ඓ': { en: 'ai', ta: 'ஐ' },
  'ඔ': { en: 'o', ta: 'ஒ' },
  'ඕ': { en: 'o', ta: 'ஓ' },
  'ඖ': { en: 'au', ta: 'ஔ' },
};

// Sinhala Vowel Signs (Matras) -> { en, ta }
const SI_MATRAS: Record<string, { en: string; ta: string }> = {
  '\u0DCF': { en: 'a', ta: '\u0BBE' }, // ා
  '\u0DD0': { en: 'a', ta: '' },       // ැ -> short a / e approximation
  '\u0DD1': { en: 'ae', ta: '\u0BBE' }, // ෑ
  '\u0DD2': { en: 'i', ta: '\u0BBF' }, // ි
  '\u0DD3': { en: 'ee', ta: '\u0BC0' }, // ී
  '\u0DD4': { en: 'u', ta: '\u0BC1' }, // ු
  '\u0DD6': { en: 'oo', ta: '\u0BC2' }, // ූ
  '\u0DD8': { en: 'ru', ta: '\u0BC1' }, // ෘ
  '\u0DD9': { en: 'e', ta: '\u0BC6' }, // ෙ
  '\u0DDA': { en: 'e', ta: '\u0BC7' }, // ේ
  '\u0DDB': { en: 'ai', ta: '\u0BC8' }, // ෛ
  '\u0DDC': { en: 'o', ta: '\u0BCA' }, // ො
  '\u0DDD': { en: 'o', ta: '\u0BCB' }, // ෝ
  '\u0DDE': { en: 'au', ta: '\u0BCC' }, // ෞ
};

function hasSinhala(text: string): boolean {
  return /[\u0D80-\u0DFF]/.test(text);
}

/**
 * Transliterates a single Sinhala-script word into English or Tamil.
 */
function transliterateSinhalaWord(word: string, target: 'en' | 'ta'): string {
  if (!hasSinhala(word)) return word;
  const chars = Array.from(word);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (SI_VOWELS[ch]) {
      out += SI_VOWELS[ch][target];
      continue;
    }
    const cons = SI_CONSONANTS[ch];
    if (cons) {
      let base = cons[target];
      let j = i + 1;

      // Handle virama + ZWJ + ර (rakaransaya) or ය (yansaya)
      if (chars[j] === '\u0DCA' && chars[j + 1] === '\u200D' && (chars[j + 2] === 'ර' || chars[j + 2] === 'ය')) {
        const conj = chars[j + 2];
        if (target === 'en') {
          base += conj === 'ර' ? 'r' : 'y';
        } else {
          base += '\u0BCD' + (conj === 'ර' ? 'ர' : 'ய');
        }
        j += 3;
      }

      const next = chars[j];
      if (next === '\u0DCA') {
        // Pure consonant (hal kirima)
        out += target === 'en' ? base : base + '\u0BCD';
        i = j;
      } else if (next && SI_MATRAS[next]) {
        out += base + SI_MATRAS[next][target];
        i = j;
      } else {
        // Inherent vowel 'a'
        // Final-syllable refinement for English (silent/short 'a' handled naturally, keep 'a' except word-final consonant clusters if needed)
        out += target === 'en' ? base + 'a' : base;
        i = j - 1;
      }
      continue;
    }

    if (ch === '\u0D82') {
      // Anusvara ං
      out += target === 'en' ? 'm' : 'ம்';
    } else if (ch === '\u0D83') {
      // Visarga ඃ
      out += target === 'en' ? 'h' : '';
    } else if (ch === '\u200D' || ch === '\u200C') {
      // skip joiners
    } else {
      out += ch;
    }
  }

  if (target === 'en' && out.length > 0) {
    // Clean common Sinhala -> English postal spelling conventions
    out = out
      .replace(/iy$/i, 'iya')
      .replace(/ww/g, 'w')
      .replace(/^(.)/, (m) => m.toUpperCase());
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Translates & transliterates dynamic data fields (project name, land name,
 * person name, address, agency, signatory title, boundaries, extent) into
 * the requested target language (`si`, `ta`, or `en`).
 */
export function translateDynamicField(text: string | undefined | null, targetLang: Language): string {
  const raw = (text ?? '').trim();
  if (!raw) return '';

  // Fast path: if target is Sinhala and text has no English letters (or mostly Sinhala), return as-is
  if (targetLang === 'si') {
    let res = raw;
    for (const item of EN_TO_LOCAL) {
      res = res.replace(item.en, item.si);
    }
    return res;
  }

  let working = raw;

  // Step 1: Apply English->Tamil mappings if input contains English administrative phrases
  if (targetLang === 'ta') {
    for (const item of EN_TO_LOCAL) {
      working = working.replace(item.en, item.ta);
    }
  }

  // Step 2: Sort phrases longest-first so compound terms match before components
  const sorted = [...DOMAIN_PHRASES].sort((a, b) => b.si.length - a.si.length);

  // Use unique tokens so already-translated Tamil/English segments aren't re-processed
  const tokenMap = new Map<string, string>();
  let tokenIdx = 0;

  for (const entry of sorted) {
    if (!working.includes(entry.si)) continue;
    const replacement = targetLang === 'ta' ? entry.ta : entry.en;
    const pattern = entry.standalone
      ? new RegExp(`(^|[\\s,;:/()\\-])${escapeRegExp(entry.si)}(?=$|[\\s,;:/()\\-.])`, 'g')
      : new RegExp(escapeRegExp(entry.si), 'g');

    working = working.replace(pattern, (...args) => {
      const token = `@@TR_${tokenIdx++}@@`;
      tokenMap.set(token, replacement);
      if (entry.standalone) {
        const prefix = args[1] || '';
        return `${prefix}${token}`;
      }
      return token;
    });
  }

  // Step 3: Transliterate any remaining Sinhala words
  if (hasSinhala(working)) {
    working = working.replace(/[\u0D80-\u0DFF\u200C\u200D]+/g, (siWord) =>
      transliterateSinhalaWord(siWord, targetLang)
    );
  }

  // Step 4: Restore protected translated tokens and tidy spacing
  for (const [token, val] of tokenMap.entries()) {
    working = working.split(token).join(val);
  }

  return working.replace(/[ \t]{2,}/g, ' ').trim();
}

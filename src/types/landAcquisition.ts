export type Language = 'si' | 'ta' | 'en';

export type ThemeMode = 'light' | 'dark';

export type ProjectStatus = 'Pending' | 'In Progress' | 'Completed' | 'On Hold';

export type AcquisitionStageCode =
  | '01_APPLICATION'
  | '02_MINISTRY_APPROVAL'
  | '03_SECTION_2'
  | '04_ADVANCE_TRACING'
  | '05_SECTION_4'
  | '06_OBJECTION_INQUIRY'
  | '07_SECTION_5'
  | '08_SECTION_6_SURVEY'
  | '09_SECTION_7'
  | '10_SECTION_8'
  | '11_SECTION_9'
  | '12_SECTION_10'
  | '13_VALUATION'
  | '14_SECTION_17_AWARD'
  | '15_COMPENSATION'
  | '16_SECTION_38'
  | '16A_SECTION_38A_PROVISO'
  | '17_HANDOVER';

export interface StageDefinition {
  code: AcquisitionStageCode;
  stepNo: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  labelEn: string;
  labelSi: string;
  labelTa: string;
  responsibleEn: string;
  responsibleSi: string;
  responsibleTa: string;
  defaultAllowedDays: number;
  legalNoteEn: string;
  legalNoteSi: string;
  legalNoteTa: string;
}

export const ACQUISITION_STAGES: StageDefinition[] = [
  {
    code: '01_APPLICATION',
    stepNo: '01',
    phase: 1,
    labelEn: 'Acquisition Request (B1/B2/B3)',
    labelSi: 'අත්පත් කර ගැනීමේ ඉල්ලීම',
    labelTa: 'காணி சுவீகரிப்பு விண்ணப்பம் (B1/B2/B3)',
    responsibleEn: 'Requesting Institution',
    responsibleSi: 'ව්‍යාපෘති ආයතනය',
    responsibleTa: 'கோரும் நிறுவனம்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Form B1 (Ministries/Depts), B2 (Corporations/Boards), or B3 (Local Authorities).',
    legalNoteSi: 'B1, B2 හෝ B3 ආකෘති මඟින් ඉල්ලීම ඉදිරිපත් කිරීම.',
    legalNoteTa: 'படிவம் B1 (அமைச்சுகள்), B2 (கூட்டுத்தாபனங்கள்) அல்லது B3 (உள்ளூராட்சி) மூலம் சமர்ப்பித்தல்.',
  },
  {
    code: '02_MINISTRY_APPROVAL',
    stepNo: '02',
    phase: 1,
    labelEn: 'Ministry Preliminary Approval',
    labelSi: 'අමාත්‍යාංශ මූලික අනුමැතිය',
    labelTa: 'அமைச்சின் ஆரம்ப அனுமதி',
    responsibleEn: 'Ministry of Lands',
    responsibleSi: 'ඉඩම් අමාත්‍යාංශය',
    responsibleTa: 'காணி அமைச்சு',
    defaultAllowedDays: 21,
    legalNoteEn: 'Initial review of public purpose and site necessity.',
    legalNoteSi: 'පොදු කාර්යයක් සඳහා අවශ්‍යතාව පරීක්ෂා කර අනුමත කිරීම.',
    legalNoteTa: 'பொது நோக்கம் மற்றும் காணித் தேவையை ஆரம்பத்தில் ஆய்வு செய்து அனுமதித்தல்.',
  },
  {
    code: '03_SECTION_2',
    stepNo: '03',
    phase: 2,
    labelEn: 'Section 2 Notice',
    labelSi: '2 වන වගන්තිය – මූලික පරීක්ෂණ',
    labelTa: 'பிரிவு 2 அறிவிப்பு – ஆரம்ப ஆய்வு',
    responsibleEn: 'Divisional Secretary',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'பிரதேச செயலாளர்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Public notice authorizing entry for preliminary inspection and boundaries.',
    legalNoteSi: 'මූලික පරීක්ෂණ සඳහා ප්‍රසිද්ධ දැන්වීම් ප්‍රදර්ශනය කිරීම.',
    legalNoteTa: 'ஆரம்ப ஆய்வு மற்றும் எல்லை சரிபார்ப்புக்காக பொது அறிவிப்பு வெளியிடல்.',
  },
  {
    code: '04_ADVANCE_TRACING',
    stepNo: '04',
    phase: 2,
    labelEn: 'Advance Tracing',
    labelSi: 'ප්‍රගමන අනුරේඛනය (Advance Tracing)',
    labelTa: 'முன்னோடி வரைபடம் (Advance Tracing)',
    responsibleEn: 'Survey Department',
    responsibleSi: 'මිනින්දෝරු දෙපාර්තමේන්තුව',
    responsibleTa: 'நில அளவைத் திணைக்களம்',
    defaultAllowedDays: 30,
    legalNoteEn: 'Preliminary survey sketch identifying proposed land extent.',
    legalNoteSi: 'මූලික මිනුම් සටහන සකස් කිරීම.',
    legalNoteTa: 'சுவீகரிக்கப்படவுள்ள காணி அளவை அடையாளப்படுத்தும் ஆரம்ப அளவைப் படம்.',
  },
  {
    code: '05_SECTION_4',
    stepNo: '05',
    phase: 3,
    labelEn: 'Section 4 Notice (Objections)',
    labelSi: '4 වන වගන්තිය – විරෝධතා කැඳවීම',
    labelTa: 'பிரிவு 4 அறிவிப்பு – ஆட்சேபனைகள்',
    responsibleEn: 'Divisional Secretary / Ministry',
    responsibleSi: 'ප්‍රාදේශීය ලේකම් / අමාත්‍යාංශය',
    responsibleTa: 'பிரதேச செயலாளர் / அமைச்சு',
    defaultAllowedDays: 14,
    legalNoteEn: 'Trilingual notice allowing not less than 14 days for written objections.',
    legalNoteSi: 'දින 14කට නොඅඩු කාලසීමාවක් තුළ විරෝධතා ඉදිරිපත් කිරීමට දැන්වීම.',
    legalNoteTa: 'எழுத்துமூல ஆட்சேபனைகளுக்கு 14 நாட்களுக்குக் குறையாத கால அவகாசம் வழங்கும் மும்மொழி அறிவிப்பு.',
  },
  {
    code: '06_OBJECTION_INQUIRY',
    stepNo: '06',
    phase: 3,
    labelEn: 'Objection Inquiry',
    labelSi: 'විරෝධතා විභාග කිරීම',
    labelTa: 'ஆட்சேபனை விசாரணை',
    responsibleEn: 'Requesting Ministry Secretary',
    responsibleSi: 'අදාළ අමාත්‍යාංශය',
    responsibleTa: 'கோரும் அமைச்சின் செயலாளர்',
    defaultAllowedDays: 21,
    legalNoteEn: 'Hearing objectors and submitting recommendations to the Minister.',
    legalNoteSi: 'විරෝධතා විමර්ශනය කර නිර්දේශ ඉදිරිපත් කිරීම.',
    legalNoteTa: 'ஆட்சேபனையாளர்களை விசாரித்து அமைச்சருக்குப் பரிந்துரைகள் சமர்ப்பித்தல்.',
  },
  {
    code: '07_SECTION_5',
    stepNo: '07',
    phase: 3,
    labelEn: 'Section 5 Declaration',
    labelSi: '5 වන වගන්තිය – අත්පත් කර ගැනීමේ ප්‍රකාශය',
    labelTa: 'பிரிவு 5 பிரகடனம் (வர்த்தமானி)',
    responsibleEn: 'Minister of Lands',
    responsibleSi: 'ඉඩම් අමාත්‍යාංශය',
    responsibleTa: 'காணி அமைச்சர்',
    defaultAllowedDays: 21,
    legalNoteEn: 'Gazetted declaration confirming the land is needed for a public purpose.',
    legalNoteSi: 'ඉඩම අත්පත් කර ගැනීම නීත්‍යනුකූලව ගැසට් මඟින් ප්‍රකාශ කිරීම.',
    legalNoteTa: 'காணி பொதுத் தேவைக்காக அவசியம் என்பதை உறுதிப்படுத்தும் வர்த்தமானி பிரகடனம்.',
  },
  {
    code: '08_SECTION_6_SURVEY',
    stepNo: '08',
    phase: 4,
    labelEn: 'Section 6 Preliminary & Final Plan',
    labelSi: '6 වන වගන්තිය – මූලික හා අවසන් පිඹුර',
    labelTa: 'பிரிவு 6 ஆரம்ப மற்றும் இறுதி வரைபடம்',
    responsibleEn: 'Survey Department',
    responsibleSi: 'මිනින්දෝරු දෙපාර්තමේන්තුව',
    responsibleTa: 'நில அளவைத் திணைக்களம்',
    defaultAllowedDays: 45,
    legalNoteEn: 'Preparation of Preliminary Plan (PP) and Final Plan defining exact lot extents.',
    legalNoteSi: 'ඉඩමේ මායිම්, ගොඩනැගිලි හා අවසන් සැලැස්ම සකස් කිරීම.',
    legalNoteTa: 'துல்லியமான துண்டு அளவுகளைக் காட்டும் ஆரம்ப (PP) மற்றும் இறுதி அளவைப் படம் தயாரித்தல்.',
  },
  {
    code: '09_SECTION_7',
    stepNo: '09',
    phase: 4,
    labelEn: 'Section 7 Gazette & Claims',
    labelSi: '7 වන වගන්තිය – හිමිකම්කරුවන් කැඳවීම',
    labelTa: 'பிரிவு 7 வர்த்தமானி மற்றும் உரிமை கோரல்',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 21,
    legalNoteEn: 'Gazette & newspaper notices summoning claimants; valuation anchor date.',
    legalNoteSi: 'ගැසට් හා පුවත්පත් දැන්වීම් මඟින් හිමිකම්කරුවන් කැඳවීම.',
    legalNoteTa: 'உரிமை கோருபவர்களை அழைக்கும் வர்த்தமானி மற்றும் பத்திரிகை அறிவிப்புகள்.',
  },
  {
    code: '10_SECTION_8',
    stepNo: '10',
    phase: 5,
    labelEn: 'Section 8 Statements',
    labelSi: '8 වන වගන්තිය – හිමිකම් තොරතුරු',
    labelTa: 'பிரிவு 8 உரிமை வாக்குமூலங்கள்',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 14,
    legalNoteEn: 'Collecting statements of owners, co-owners, mortgagees, and occupants.',
    legalNoteSi: 'හිමිකරුවන්, උකස්කරුවන් හා භුක්තිකරුවන්ගේ ප්‍රකාශ ලබා ගැනීම.',
    legalNoteTa: 'உரிமையாளர்கள், இணை உரிமையாளர்கள், அடகுதாரர்களின் வாக்குமூலங்களைப் பெறுதல்.',
  },
  {
    code: '11_SECTION_9',
    stepNo: '11',
    phase: 5,
    labelEn: 'Section 9 Inquiry',
    labelSi: '9 වන වගන්තිය – හිමිකම් විමර්ශනය',
    labelTa: 'பிரிவு 9 உரிமை விசாரணை',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ඉඩම් අත්පත් කර ගැනීමේ නිලධාරියා',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 30,
    legalNoteEn: 'Examining deeds, plans, inheritance, buildings, crops, and market value claims.',
    legalNoteSi: 'ඔප්පු, පිඹුරු, උරුම ලේඛන හා වන්දි ඉල්ලීම් විභාග කිරීම.',
    legalNoteTa: 'உறுதிகள், வரைபடங்கள், வாரிசுரிமை, கட்டிடங்கள் மற்றும் பயிர் மதிப்புகளை விசாரித்தல்.',
  },
  {
    code: '12_SECTION_10',
    stepNo: '12',
    phase: 5,
    labelEn: 'Section 10 Decision',
    labelSi: '10 වන වගන්තිය – හිමිකම් තීරණය',
    labelTa: 'பிரிவு 10 உரிமைத் தீர்மானம்',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ඉඩම් අත්පත් කර ගැනීමේ නිලධාරියා',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 14,
    legalNoteEn: 'Title determination; 14-day window to request District Court reference if disputed.',
    legalNoteSi: 'හිමිකම් තීරණය දැනුම් දීම (දින 14ක් තුළ අධිකරණ යොමු කිරීමේ අයිතිය).',
    legalNoteTa: 'உரிமைத் தீர்மானம்; சர்ச்சை இருப்பின் 14 நாட்களுக்குள் மாவட்ட நீதிமன்றம் கோரும் உரிமை.',
  },
  {
    code: '13_VALUATION',
    stepNo: '13',
    phase: 5,
    labelEn: 'Valuation (Sec 45/46)',
    labelSi: 'තක්සේරු වාර්තාව (45/46 වගන්ති)',
    labelTa: 'மதிப்பீட்டு அறிக்கை (பிரிவு 45/46)',
    responsibleEn: 'Department of Valuation',
    responsibleSi: 'තක්සේරු දෙපාර්තමේන්තුව',
    responsibleTa: 'மதிப்பீட்டுத் திணைக்களம்',
    defaultAllowedDays: 45,
    legalNoteEn: 'Market value assessed as of Section 7 Gazette date plus buildings and crops.',
    legalNoteSi: '7 වන වගන්ති ගැසට් දිනයේ වෙළෙඳපොළ වටිනාකම අනුව තක්සේරු කිරීම.',
    legalNoteTa: 'பிரிவு 7 வர்த்தமானி திகதி சந்தை மதிப்பு, கட்டிடங்கள் மற்றும் பயிர்களின் மதிப்பீடு.',
  },
  {
    code: '14_SECTION_17_AWARD',
    stepNo: '14',
    phase: 5,
    labelEn: 'Section 17 Award',
    labelSi: '17 වන වගන්තිය – වන්දි තීරණය (Award)',
    labelTa: 'பிரிவு 17 நட்டஈட்டுத் தீர்மானம் (Award)',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ඉඩම් අත්පත් කර ගැනීමේ නිලධාරියා',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 14,
    legalNoteEn: 'Formal compensation award; Board of Review appeal option if dissatisfied.',
    legalNoteSi: 'නිල වන්දි තීරණය (Award) නිකුත් කිරීම.',
    legalNoteTa: 'அதிகாரபூர்வ நட்டஈட்டுத் தீர்மானம்; அதிருப்தி இருப்பின் மேன்முறையீட்டு சபை வாய்ப்பு.',
  },
  {
    code: '15_COMPENSATION',
    stepNo: '15',
    phase: 6,
    labelEn: 'Compensation & Interest Payment',
    labelSi: 'වන්දි හා පොලී මුදල් ගෙවීම',
    labelTa: 'நட்டஈடு மற்றும் வட்டி வழங்கல்',
    responsibleEn: 'Accounts / Land Division (DS)',
    responsibleSi: 'ගිණුම් / ඉඩම් අංශය (ප්‍රා.ලේ.)',
    responsibleTa: 'கணக்கு / காணிப் பிரிவு (பி.செ)',
    defaultAllowedDays: 30,
    legalNoteEn: 'Identity/bank verification and disbursement or statutory court deposit.',
    legalNoteSi: 'අනන්‍යතාව හා බැංකු ගිණුම් පරීක්ෂාවෙන් පසු වන්දි හා පොලී ගෙවීම.',
    legalNoteTa: 'அடையாள மற்றும் வங்கி சரிபார்ப்பின் பின்னர் நட்டஈடு மற்றும் வட்டி செலுத்தல்.',
  },
  {
    code: '16_SECTION_38',
    stepNo: '16',
    phase: 6,
    labelEn: 'Section 38 Vesting Order',
    labelSi: '38 වන වගන්තිය – රජයට පවරා ගැනීම',
    labelTa: 'பிரிவு 38 உரித்தாக்கல் கட்டளை',
    responsibleEn: 'Minister / Divisional Secretary',
    responsibleSi: 'අමාත්‍යවරයා / ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'அமைச்சர் / பிரதேச செயலாளர்',
    defaultAllowedDays: 21,
    legalNoteEn: 'Gazetted vesting order taking formal state possession.',
    legalNoteSi: 'ගැසට් නියෝගය මඟින් ඉඩමේ භුක්තිය රජයට ලබා ගැනීම.',
    legalNoteTa: 'காணியை அரச உடமையாக்கும் வர்த்தமானி உரித்தாக்கல் கட்டளை.',
  },
  {
    code: '16A_SECTION_38A_PROVISO',
    stepNo: '38(a)',
    phase: 6,
    labelEn: 'Section 38(a) Proviso (Urgent)',
    labelSi: '38 "අ" අතුරු විධාන (හදිසි භුක්තිය)',
    labelTa: 'பிரிவு 38(அ) அவசர சுவீகரிப்பு விதி',
    responsibleEn: 'Minister / Divisional Secretary',
    responsibleSi: 'අමාත්‍යවරයා / ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'அமைச்சர் / பிரதேச செயலாளர்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Urgency proviso taking immediate possession prior to regular award.',
    legalNoteSi: 'හදිසි අවශ්‍යතා මත සාමාන්‍ය ක්‍රියාවලියට පෙර භුක්තිය ගැනීම.',
    legalNoteTa: 'அவசரத் தேவையின் அடிப்படையில் நட்டஈட்டுக்கு முன் உடனடி உடைமை பெறல்.',
  },
  {
    code: '17_HANDOVER',
    stepNo: '17',
    phase: 6,
    labelEn: 'Handover & State Registration',
    labelSi: 'ආයතනයට භාරදීම හා ලියාපදිංචිය',
    labelTa: 'நிறுவன ஒப்படைப்பு மற்றும் அரச பதிவு',
    responsibleEn: 'Divisional Secretary',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'பிரதேச செயலாளர்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Registering state title and issuing legal handover documents to project agency.',
    legalNoteSi: 'රජයේ ඉඩමක් ලෙස ලියාපදිංචි කර ව්‍යාපෘති ආයතනයට භාරදීම.',
    legalNoteTa: 'அரச காணியாகப் பதிவு செய்து திட்ட நிறுவனத்திடம் சட்ட ஆவணங்களை ஒப்படைத்தல்.',
  },
];

// Exact 14-table Google Sheets Schema from Google_sheets_column_names_5898408e.pdf
export interface LandProject {
  id: string;
  project_name: string;
  project_type: string; // B1, B2, B3 or Road / School / Hospital / Irrigation
  location: string;
  start_date: string;
  status: ProjectStatus;
  created_at: string;
  project_description: string;
  divisional_secretariat: string;
  gn_division: string;
  gazette_number: string;
  remarks: string;
  requesting_institution: string;
  ministry_reference_number: string;
  applicant_institution_ref: string;
  acquisition_ref: string;
  project_code: string;
  // Non-destructive app tracking metadata (stored in extension sheet if synced)
  data_entry_completed?: boolean;
  data_entry_verified_date?: string;
}

export interface LandParcel {
  id: string;
  parcel_number: string;
  project_id: string;
  lotNo: string;
  block: string;
  surveyPlan: string;
  village: string;
  GnDivision: string;
  land_extent: string;
  location: string;
  acquisition_reference: string;
  current_status: AcquisitionStageCode;
  status_date: string;
  created_at: string;
  gazette_reference_no: string;
  preliminary_plan_no: string;
}

export interface LandPerson {
  id: string;
  parcel_id: string;
  person_name: string;
  nic_number: string;
  address: string;
  contact_number: string;
  current_status: string;
  status_date: string;
  created_at: string;
  ownership_type: 'Sole Owner' | 'Co-Owner' | 'Heir' | 'Mortgagee' | 'Lessee';
  ownership_share: string;
}

export interface LandCompensation {
  id: string;
  parcel_id: string;
  person_id: string;
  compensation_amount: number;
  current_status: 'Pending Valuation' | 'Awarded' | 'Partially Paid' | 'Paid' | 'Deposited in Court';
  status_date: string;
  voucher_number: string;
  payment_date: string;
  notes: string;
  created_at: string;
  valuation_date: string;
  land_value: number;
  building_value: number;
  crop_value: number;
  other_approved: number;
}

export interface LandInterest {
  id: string;
  parcel_id: string;
  person_id: string;
  interest_period_from: string;
  interest_period_to: string;
  interest_rate: number;
  interest_amount: number;
  current_status: 'Calculated' | 'Approved' | 'Paid' | 'Pending';
  status_date: string;
  voucher_number: string;
  payment_date: string;
  notes: string;
  created_at: string;
}

export interface LandPayment {
  id: string;
  payment_reference: string;
  parcel_id: string;
  person_id: string;
  payment_type: 'Compensation' | 'Interest' | 'Advance' | 'Court Deposit';
  payment_date: string;
  amount: number;
  payment_method: 'Bank Transfer' | 'Cheque' | 'Treasury Deposit';
  bank_reference: string;
  receipt_number: string;
  voucher_number: string;
  entered_by: string;
  status: 'Completed' | 'Pending' | 'Verified';
  notes: string;
  created_at: string;
}

export interface SheetUser {
  id: string;
  username: string;
  password_hash: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  notification_type: string;
  record_id: string;
  status_id: string;
  status_occurrence_id: string;
  is_dismissed: boolean;
  dismissed_by: string;
  dismissed_at: string;
  created_at: string;
  updated_at: string;
}

export interface StatusWorkflowAlert {
  id: string;
  workflow_code: string;
  project_id: string;
  parcel_id: string;
  person_id: string;
  compensation_id: string;
  interest_id: string;
  latest_status: AcquisitionStageCode;
  next_status: AcquisitionStageCode;
  allowed_days: number;
  entered_date: string;
  due_date: string;
  is_completed: boolean;
  completed_by: string;
  completed_at: string;
  created_at: string;
  updated_at: string;
}

export interface LandStatusHistory {
  id: string;
  parcel_id: string;
  previous_status: string;
  new_status: string;
  status_date: string;
  action_note: string;
  created_at: string;
}

export interface LandParcelPersonStage {
  id: string;
  parcel_id: string;
  person_id: string;
  current_status: string;
  status_date: string;
  created_at: string;
  updated_at: string;
}

export interface LandInterestStatusHistory {
  id: string;
  interest_id: string;
  status_id: string;
  status_date: string;
  created_at: string;
}

export interface ParcelPersonDeadline {
  id: string;
  parcel_id: string;
  person_id: string;
  deadline_description: string;
  deadline_date: string;
  is_acknowledged: boolean;
  acknowledged_by: string;
  acknowledged_at: string;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  id: string;
  user_id: string;
  username: string;
  action: string;
  module: string;
  record_id: string;
  previous_value: string;
  new_value: string;
  created_at: string;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface DriveMediaItem {
  id: string;
  name: string;
  category: 'survey_plan' | 'before_photo' | 'after_photo';
  folderName: 'Survey_Plans' | 'Parcel_Before_After_Photos';
  driveFileId?: string;
  webViewLink?: string;
  previewDataUrl?: string;
  uploadedAt: string;
  uploadedBy: string;
  notes?: string;
}

export interface ParcelGisMeta {
  parcel_id: string;
  centroid: LatLngPoint;
  polygon: LatLngPoint[];
  kmlSourceName?: string;
  areaSqMeters?: number;
  media: DriveMediaItem[];
}

export interface LandAcquisitionDataset {
  Land_projects: LandProject[];
  land_parcel: LandParcel[];
  Land_person: LandPerson[];
  land_compensation: LandCompensation[];
  land_interest: LandInterest[];
  land_payments: LandPayment[];
  Users: SheetUser[];
  notifications: NotificationRecord[];
  status_workflow_alerts: StatusWorkflowAlert[];
  land_status_history: LandStatusHistory[];
  land_parcel_person_stages: LandParcelPersonStage[];
  land_interest_status_history: LandInterestStatusHistory[];
  Parcels_persons_deadlines: ParcelPersonDeadline[];
  audit_log: AuditLogEntry[];
  parcel_gis_media: Record<string, ParcelGisMeta>;
}

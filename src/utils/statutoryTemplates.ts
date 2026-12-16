import {
  GAZETTE_CATEGORY_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  formatOptionByLang,
  type LandCompensation,
  type LandInterest,
  type LandParcel,
  type LandPerson,
  type LandProject,
  type Language,
  type OfficeSettings,
} from '../types/landAcquisition';
import { translateDynamicField } from './trilingualTranslator';

export type DocOutputLanguage = Language | 'trilingual';

export type NoticeTemplateCategory = 'main_notice' | 'sub_section' | 'gazette';

export interface NoticeSectionOption {
  code: string;
  category: NoticeTemplateCategory;
  labelSi: string;
  labelTa: string;
  labelEn: string;
  legalTitleSi: string;
  legalTitleTa: string;
  legalTitleEn: string;
}

export const STATUTORY_NOTICE_SECTIONS: NoticeSectionOption[] = [
  // =========================================================================
  // 1. Main Section Notices (Existing codes preserved for 100% compatibility)
  // =========================================================================
  {
    code: 'SEC_2',
    category: 'main_notice',
    labelSi: '2 වන වගන්තිය – මූලික පරීක්ෂණ දැන්වීම',
    labelTa: 'பிரிவு 2 – ஆரம்ப விசாரணை அறிவிப்பு',
    labelEn: 'Section 2 – Preliminary Investigation Notice',
    legalTitleSi: '1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය) 2 වැනි වගන්තිය යටතේ දැන්වීමයි',
    legalTitleTa: '1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் (திருத்தப்பட்ட அத்தியாயம் 460) பிரிவு 2 இன் கீழான அறிவிப்பு',
    legalTitleEn: 'Notice under Section 2 of the Land Acquisition Act (Chapter 460, as amended)',
  },
  {
    code: 'SEC_4',
    category: 'main_notice',
    labelSi: '4 වන වගන්තිය – විරෝධතා කැඳවීමේ දැන්වීම',
    labelTa: 'பிரிவு 4 – ஆட்சேபனைகள் கோரும் அறிவிப்பு',
    labelEn: 'Section 4 – Notice Calling for Objections',
    legalTitleSi: '1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය) 4 වෙනි වගන්තිය යටතේ දැන්වීමයි',
    legalTitleTa: '1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 4 இன் கீழான அறிவிப்பு',
    legalTitleEn: 'Notice under Section 4 of the Land Acquisition Act (Chapter 460, as amended)',
  },
  {
    code: 'SEC_5',
    category: 'main_notice',
    labelSi: '5 වන වගන්තිය – අත්පත් කර ගැනීමේ ප්‍රකාශය',
    labelTa: 'பிரிவு 5 – சுவீகரிப்புப் பிரகடனம்',
    labelEn: 'Section 5 – Declaration of Acquisition',
    legalTitleSi: '1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය) 5 වැනි වගන්තිය යටතේ ප්‍රකාශය',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 5 இன் கீழான பிரகடனம்',
    legalTitleEn: 'Declaration under Section 5 of the Land Acquisition Act (Chapter 460, as amended)',
  },
  {
    code: 'SEC_6',
    category: 'main_notice',
    labelSi: '6 වන වගන්තිය – මැනුම් හා පිඹුරු දැන්වීම',
    labelTa: 'பிரிவு 6 – நில அளவை மற்றும் வரைபட அறிவிப்பு',
    labelEn: 'Section 6 – Survey & Preliminary Plan Notice',
    legalTitleSi: 'ඉඩම් අත්කර ගැනීමේ පනතේ 6 වන වගන්තිය යටතේ මැනුම් කටයුතු පිළිබඳ දැන්වීම',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 6 இன் கீழான நில அளவை அறிவிப்பு',
    legalTitleEn: 'Notice under Section 6 (Preliminary & Final Survey Plan)',
  },
  {
    code: 'SEC_7',
    category: 'main_notice',
    labelSi: '7 වන වගන්තිය – හිමිකම්කරුවන් කැඳවීමේ දැන්වීම',
    labelTa: 'பிரிவு 7 – உரிமையாளர்களை அழைக்கும் அறிவிப்பு',
    labelEn: 'Section 7 – Notice Calling for Claims',
    legalTitleSi: 'අත්කර ගැනීමේ පනත (460 වන පරිච්ඡේදය) 7 වන වගන්තිය යටතේ දැන්වීම',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் (அத்தியாயம் 460) பிரிவு 7 இன் கீழ் உரிமை கோரும் அறிவிப்பு',
    legalTitleEn: 'Notice under Section 7 of the Land Acquisition Act (Chapter 460)',
  },
  {
    code: 'SEC_8',
    category: 'main_notice',
    labelSi: '8 වන වගන්තිය – හිමිකම් තොරතුරු ලබාගැනීම',
    labelTa: 'பிரிவு 8 – உரிமை விவரங்களைப் பெறும் அறிவிப்பு',
    labelEn: 'Section 8 – Statement of Ownership Notice',
    legalTitleSi: 'ඉඩම් අත්කර ගැනීමේ පනතේ 8 වන වගන්තිය යටතේ ප්‍රකාශ කැඳවීමේ දැන්වීම',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 8 இன் கீழ் உரிமை வாக்குமூலம் கோரும் அறிவிப்பு',
    legalTitleEn: 'Notice under Section 8 for Statements of Interest',
  },
  {
    code: 'SEC_9',
    category: 'main_notice',
    labelSi: '9 වන වගන්තිය – 9 පරීක්ෂණය යටතේ කැඳවීම් ලිපිය',
    labelTa: 'பிரிவு 9 – உரிமை விசாரணை அழைப்புக் கடிதம்',
    labelEn: 'Section 9 – Title Inquiry Summons Letter',
    legalTitleSi: '1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය) 9 පරීක්ෂණය යටතේ කැඳවීම් ලිපිය',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 9 உரிமை விசாரணை அழைப்புக் கடிதம்',
    legalTitleEn: 'Summons Letter for Title Inquiry under Section 9 of the Land Acquisition Act',
  },
  {
    code: 'SEC_10_1A',
    category: 'main_notice',
    labelSi: '10(1)(අ) වගන්තිය – හිමිකම් තීරණ දැන්වීම (Auto)',
    labelTa: 'பிரிவு 10(1)(அ) – உரிமைத் தீர்மான அறிவிப்பு (Auto)',
    labelEn: 'Section 10(1)(a) – Title Decision Notice (Auto)',
    legalTitleSi: '1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 10(1)(අ) වගන්තිය යටතේ හිමිකම් තීරණය',
    legalTitleTa: '1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 10(1)(அ) இன் கீழ் உரிமைத் தீர்மானம்',
    legalTitleEn: 'Notice of Title Determination under Section 10(1)(a)',
  },
  {
    code: 'SEC_17',
    category: 'main_notice',
    labelSi: '17 වන වගන්තිය – 17 වන තීරණය (Award)',
    labelTa: 'பிரிவு 17 – நட்டஈட்டுத் தீர்மானம் (17 ஆம் தீர்மானம் / Award)',
    labelEn: 'Section 17 – Compensation Award (17th Determination)',
    legalTitleSi: '1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනත (460 වන පරිච්ඡේදය) — 17 වන තීරණය',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் (அத்தியாயம் 460) பிரிவு 17 — நட்டஈட்டுத் தீர்மானம்',
    legalTitleEn: 'Determination / Award under Section 17 of the Land Acquisition Act (Chapter 460)',
  },
  {
    code: 'SEC_38',
    category: 'main_notice',
    labelSi: '38 වන වගන්තිය – ඉඩම් අත්කර ගැනීමේ සහතික පත්‍රය',
    labelTa: 'பிரிவு 38 – காணி சுவீகரிப்புச் சான்றிதழ்',
    labelEn: 'Section 38 – Certificate of Land Acquisition & Possession',
    legalTitleSi: '1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය) ඉඩම් අත්කර ගැනීමේ සහතික පත්‍රයයි',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் (பிரிவு 38) காணி சுவீகரிப்பு மற்றும் உடைமைச் சான்றிதழ்',
    legalTitleEn: 'Certificate of Land Acquisition & Taking Possession (Section 38)',
  },
  {
    code: 'SEC_38A',
    category: 'main_notice',
    labelSi: '38(අ) අතුරු විධාන – හදිසි භුක්තිය ගැනීමේ දැන්වීම',
    labelTa: 'பிரிவு 38(அ) – அவசர உடைமை எடுத்தல் அறிவிப்பு',
    labelEn: 'Section 38(a) Proviso – Urgent Possession Notice',
    legalTitleSi: 'ඉඩම් අත්කර ගැනීමේ පනතේ 38(අ) අතුරු විධාන යටතේ හදිසි භුක්තිය භාර ගැනීමේ දැන්වීම',
    legalTitleTa: 'காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 38(அ) விதியின் கீழ் அவசர உடைமை பெறும் அறிவிப்பு',
    legalTitleEn: 'Section 38(a) Proviso – Urgent Possession Notice',
  },
  {
    code: 'SEC_HANDOVER',
    category: 'main_notice',
    labelSi: 'ආයතනයට භාරදීමේ හා ලියාපදිංචි කිරීමේ සහතිකය',
    labelTa: 'நிறுவன ஒப்படைப்பு மற்றும் பதிவுச் சான்றிதழ்',
    labelEn: 'Formal Handover & Registration Certificate to Agency',
    legalTitleSi: 'අත්පත් කරගත් ඉඩම ඉල්ලුම්කාර ආයතනය වෙත භාරදීමේ සහතික පත්‍රය',
    legalTitleTa: 'சுவீகரிக்கப்பட்ட காணியை விண்ணப்ப நிறுவனத்திடம் ஒப்படைக்கும் சான்றிதழ்',
    legalTitleEn: 'Certificate of Handover of Acquired Land Parcel to Agency',
  },

  // =========================================================================
  // 2. Sub-Section Notifications (උප වගන්ති අනුව නිවේදන හා නිල ආකෘති)
  // =========================================================================
  {
    code: 'SUB_2_2',
    category: 'sub_section',
    labelSi: '2(2) උප වගන්තිය – මැනුම් හා ග්‍රා.නි. ප්‍රදර්ශන නිවේදනය',
    labelTa: 'உப பிரிவு 2(2) – நில அளவை & கிரா.சே. காட்சிப்படுத்தல் அறிவித்தல்',
    labelEn: 'Sub-Sec 2(2) – Survey Entry & GN Display Notification',
    legalTitleSi: '2(1) / 2(2) උප වගන්ති යටතේ මැනුම් බලය පැවරීම හා ප්‍රදර්ශන නිවේදනය',
    legalTitleTa: 'பிரிவு 2(1) / 2(2) இன் கீழ் நில அளவை மற்றும் காட்சிப்படுத்தல் அறிவித்தல்',
    legalTitleEn: 'Notification under Sub-Sections 2(1) & 2(2) – Survey Authorization',
  },
  {
    code: 'SUB_4_1',
    category: 'sub_section',
    labelSi: '4(1) / 4(3) උප වගන්තිය – විරෝධතා කැඳවීම් නිවේදනය',
    labelTa: 'உப பிரிவு 4(1) / 4(3) – ஆட்சேபனை விசாரணை அறிவித்தல்',
    labelEn: 'Sub-Sec 4(1)/(3) – Objection Notice & Inquiry',
    legalTitleSi: '4 වෙනි වගන්තියේ (3) වැනි උප වගන්තිය යටතේ විරෝධතා කැඳවීමේ නිවේදනය',
    legalTitleTa: 'பிரிவு 4(1) / 4(3) இன் கீழ் ஆட்சேபனை கோரல் அறிவித்தல்',
    legalTitleEn: 'Notification under Sub-Sections 4(1) & 4(3) – Objections',
  },
  {
    code: 'SUB_6_SURVEY_REQ',
    category: 'sub_section',
    labelSi: '6 වගන්තිය – මැනීමට කරනු ලබන ඉල්ලීම (Survey Requisition)',
    labelTa: 'பிரிவு 6 – நில அளவை விண்ணப்பப் படிவம் (Survey Requisition)',
    labelEn: 'Section 6 – Requisition for Land Survey (Items 01–13)',
    legalTitleSi: 'ජ්‍යෙෂ්ඨ මිනින්දෝරු අධිකාරී වෙත යවන මැනීමට කරනු ලබන ඉල්ලීම (අංක 01–13)',
    legalTitleTa: 'சிரேஷ்ட நில அளவை அத்தியட்சகருக்கு அனுப்பும் நில அளவைக் கோரிக்கை (01–13)',
    legalTitleEn: 'Requisition to Senior Superintendent of Surveys (Items 01–13)',
  },
  {
    code: 'SUB_9_1',
    category: 'sub_section',
    labelSi: '9(1) / 9(2) උප වගන්තිය – 9 පරීක්ෂණ කැඳවීම (ලේඛන 01–10)',
    labelTa: 'உப பிரிவு 9(1)/(2) – உரிமை விசாரணை அழைப்பு (ஆவணங்கள் 01–10)',
    labelEn: 'Sub-Sec 9(1)/(2) – Title Inquiry Summons (Checklist 01–10)',
    legalTitleSi: '9(1) / 9(2) උප වගන්ති යටතේ හිමිකම් පරීක්ෂණ කැඳවීම් ලිපිය (ලේඛන 01–10)',
    legalTitleTa: 'பிரிவு 9(1) / 9(2) இன் கீழ் உரிமை விசாரணை அழைப்பு (01–10)',
    legalTitleEn: 'Title Inquiry Summons under Sub-Sections 9(1) & 9(2)',
  },
  {
    code: 'SUB_10_1A',
    category: 'sub_section',
    labelSi: '10(1)(අ) උප වගන්තිය – සම්පූර්ණ හිමිකම් තීරණය (Edit කළ හැකි Auto)',
    labelTa: 'உப பிரிவு 10(1)(அ) – முழுமையான உரிமைத் தீர்மானம் (Editable Auto)',
    labelEn: 'Sub-Sec 10(1)(a) – Complete Editable Title Decision (Auto)',
    legalTitleSi: '1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 10(1)(අ) උප වගන්තිය යටතේ හිමිකම් තීරණය',
    legalTitleTa: '1950 ஆம் ஆண்டின் 9 ஆம் இலக்க சட்டத்தின் பிரிவு 10(1)(அ) இன் கீழ் முழுமையான உரிமைத் தீர்மானம்',
    legalTitleEn: 'Complete Title Decision Notification under Section 10(1)(a)',
  },
  {
    code: 'SUB_10_1B',
    category: 'sub_section',
    labelSi: '10(1)(ආ) උප වගන්තිය – නීතිපති / දිසා අධිකරණ යොමු නිවේදනය',
    labelTa: 'உப பிரிவு 10(1)(ஆ) – சட்டமா அதிபர் / மாவட்ட நீதிமன்ற ஆற்றுகை',
    labelEn: 'Sub-Sec 10(1)(b) – Attorney General / District Court Reference',
    legalTitleSi: 'පනතේ 10(1)(ආ) උප වගන්තිය යටතේ හිමිකම් ආරවුල නීතිපති / දිසා අධිකරණය වෙත යොමු කිරීම',
    legalTitleTa: 'பிரிவு 10(1)(ஆ) இன் கீழ் சட்டமா அதிபர் / மாவட்ட நீதிமன்ற ஆற்றுகை அறிவித்தல்',
    legalTitleEn: 'Court / Attorney General Reference Notification under Section 10(1)(b)',
  },
  {
    code: 'SUB_15',
    category: 'sub_section',
    labelSi: '15 වන වගන්තිය – හිමිකම් නොකී ඉඩම් පිළිබඳ නිවේදනය',
    labelTa: 'பிரிவு 15 – உரிமை கோரப்படாத காணி அறிவித்தல்',
    labelEn: 'Section 15 – Unclaimed Land Notification',
    legalTitleSi: '15 වන වගන්තිය යටතේ හිමිකම් නොකියන ලද ඉඩම් කොටස පිළිබඳ නිවේදනය',
    legalTitleTa: 'பிரிவு 15 இன் கீழ் உரிமை கோரப்படாத காணித் துண்டு குறித்த அறிவித்தல்',
    legalTitleEn: 'Notification under Section 15 (No Claims Submitted)',
  },
  {
    code: 'SUB_17_1',
    category: 'sub_section',
    labelSi: '17(1) / 17(2) උප වගන්තිය – 17 වන තීරණය හා සමාලෝචන මණ්ඩල ඇපෑල්',
    labelTa: 'உப பிரிவு 17(1)/(2) – 17 ஆம் தீர்மானம் & மேன்முறையீட்டு அறிவித்தல்',
    labelEn: 'Sub-Sec 17(1)/(2) – 17th Award & Board of Review Appeal Notice',
    legalTitleSi: '17(1) / 17(2) උප වගන්ති යටතේ 17 වන තීරණය හා දින 21 සමාලෝචන මණ්ඩල අභියාචනා නිවේදනය',
    legalTitleTa: 'பிரிவு 17(1) / 17(2) இன் கீழ் நட்டஈட்டுத் தீர்மானம் மற்றும் 21 நாள் மேன்முறையீட்டு அறிவித்தல்',
    legalTitleEn: 'Award & 21-Day Board of Review Appeal Notice under Section 17(1)/(2)',
  },
  {
    code: 'SUB_33_D25',
    category: 'sub_section',
    labelSi: '33 වගන්තිය (ඩී-25) – දිසා අධිකරණයේ වන්දි තැන්පත් කිරීමේ අයදුම',
    labelTa: 'பிரிவு 33 (டி-25) – மாவட்ட நீதிமன்ற நட்டஈடு வைப்பு விண்ணப்பம்',
    labelEn: 'Section 33 (Form D-25) – District Court Deposit Application',
    legalTitleSi: 'ඩී - 25 | 33 වන වගන්තිය යටතේ දිසා අධිකරණයේ වන්දි මුදල් තැන්පත් කිරීමේ අයදුම්පත',
    legalTitleTa: 'படிவம் டி-25 | பிரிவு 33 இன் கீழ் மாவட்ட நீதிமன்றத்தில் நட்டஈடு வைப்பு விண்ணப்பம்',
    legalTitleEn: 'Form D-25 | Application to Deposit Compensation in District Court (Section 33)',
  },
  {
    code: 'SUB_33_1',
    category: 'sub_section',
    labelSi: '33 වන වගන්තිය (ඩී-22) – අධිකරණයේ මුදල් බැර කළ බව දැන්වීම',
    labelTa: 'பிரிவு 33 (டி-22) – நீதிமன்ற வைப்பு அறிவித்தல்',
    labelEn: 'Section 33 (Form D-22) – Notice of Court Deposit',
    legalTitleSi: 'ඩී - 22 | 33 වන වගන්තිය යටතේ දිසා අධිකරණයේ වන්දි මුදල් බැර කර ඇති බව දැන්වීමයි',
    legalTitleTa: 'படிவம் டி-22 | பிரிவு 33 இன் கீழ் நீதிமன்றத்தில் நட்டஈடு வைப்பு செய்யப்பட்ட அறிவித்தல்',
    legalTitleEn: 'Form D-22 | Notice of Compensation Deposited in District Court under Section 33',
  },
  {
    code: 'SUB_38A_REQ',
    category: 'sub_section',
    labelSi: '38(අ) උප වගන්තිය – 38(අ) ආඥාව නිකුත් කරන ලෙස අමාත්‍යාංශ ඉල්ලීම (01–09)',
    labelTa: 'உப பிரிவு 38(அ) – 38(அ) கட்டளை கோரும் அமைச்சுக் கடிதம் (01–09)',
    labelEn: 'Sub-Sec 38(a) – Request to Ministry for 38(a) Order (Points 01–09)',
    legalTitleSi: '38(අ) ආඥාව නිකුත් කරන මෙන් ඉඩම් අමාත්‍යාංශ ලේකම් වෙත යවන ඉල්ලීම් ලිපිය (01–09)',
    legalTitleTa: 'பிரிவு 38(அ) கட்டளை வெளியிடக் கோரும் காணி அமைச்சுக் கடிதம் (01–09)',
    legalTitleEn: 'Request to Ministry of Lands for Section 38(a) Proviso Order (Points 01–09)',
  },
  {
    code: 'SUB_39_1',
    category: 'sub_section',
    labelSi: '39(1) උප වගන්තිය – ප්‍රත්‍යාදිෂ්ට කිරීමේ නිවේදනය',
    labelTa: 'உப பிரிவு 39(1) – சுவீகரிப்பு ரத்து (பிரத்தியாதிஷ்ட) அறிவித்தல்',
    labelEn: 'Sub-Sec 39(1) – Revocation (Prathyadishtta) Notification',
    legalTitleSi: 'පනතේ 39(1) උප වගන්තිය යටතේ අත්පත් කර ගැනීමේ ආඥාව ප්‍රත්‍යාදිෂ්ට කිරීමේ නිවේදනය',
    legalTitleTa: 'பிரிவு 39(1) இன் கீழ் சுவீகரிப்புக் கட்டளையை ரத்து செய்யும் அறிவித்தல்',
    legalTitleEn: 'Notification of Revocation of Vesting Order under Section 39(1)',
  },
  {
    code: 'SUB_39A_1',
    category: 'sub_section',
    labelSi: '39(අ)(1) උප වගන්තිය – අවසතු කිරීමේ නිවේදනය',
    labelTa: 'உப பிரிவு 39(அ)(1) – காணி விடுவிப்பு (அவசத்து) அறிவித்தல்',
    labelEn: 'Sub-Sec 39A(1) – Divesting (Awasathu) Notification',
    legalTitleSi: 'පනතේ 39(අ)(1) උප වගන්තිය යටතේ ඉඩම අවසතු කර ආපසු භාරදීමේ නිවේදනය',
    legalTitleTa: 'பிரிவு 39(அ)(1) இன் கீழ் காணியை விடுவித்து திருப்பி ஒப்படைக்கும் அறிவித்தல்',
    legalTitleEn: 'Notification of Divesting of Acquired Land under Section 39A(1)',
  },
  {
    code: 'SUB_42',
    category: 'sub_section',
    labelSi: '42 වන වගන්තිය – නිරවුල් භුක්තිය භාර ගැනීමේ / ඉවත් කිරීමේ නිවේදනය',
    labelTa: 'பிரிவு 42 – உடைமை ஒப்படைப்பு / அகற்றல் அறிவித்தல்',
    labelEn: 'Section 42 – Vacant Possession / Ejectment Notification',
    legalTitleSi: 'පනතේ 42 වන වගන්තිය යටතේ නිරවුල් භුක්තිය භාරදීම පිළිබඳ නිවේදනය',
    legalTitleTa: 'பிரிவு 42 இன் கீழ் தடையற்ற உடைமையை ஒப்படைப்பது குறித்த அறிவித்தல்',
    legalTitleEn: 'Notification for Delivery of Vacant Possession under Section 42',
  },
  {
    code: 'SUB_44_1',
    category: 'sub_section',
    labelSi: '44(1) / 44(2) උප වගන්තිය – 44 වන වගන්තිය යටතේ ඉඩම් පැවරීමේ සහතික පත්‍රය',
    labelTa: 'உப பிரிவு 44(1)/(2) – பிரிவு 44 காணி மாற்றல் சான்றிதழ்',
    labelEn: 'Sub-Sec 44(1)/(2) – Section 44 Certificate of Transfer of Land',
    legalTitleSi: '44 වන වගන්තිය යටතේ ඉඩමක් පැවරීමේ සහතික පත්‍රයයි (පළමුවන හා දෙවෙනි උපලේඛණ සහිතව)',
    legalTitleTa: 'பிரிவு 44 இன் கீழ் காணி மாற்றல் சான்றிதழ் (முதலாம், இரண்டாம் அட்டவணைகள்)',
    legalTitleEn: 'Certificate of Transfer of Land under Section 44 (Schedules I & II)',
  },
  {
    code: 'SUB_REG_SCHEDULE',
    category: 'sub_section',
    labelSi: 'රජයේ අයිතිය ලියාපදිංචිය – පළමුවන උපලේඛනය හා ඔප්පු විස්තර',
    labelTa: 'அரச உரிமைப் பதிவு – முதலாம் அட்டவணை & உறுதி விவரங்கள்',
    labelEn: 'State Title Registration – First Schedule & Deed Particulars',
    legalTitleSi: 'පළමුවන උපලේඛනය — රජයේ අයිතිය ලියාපදිංචිය සඳහා ගැසට් සත්‍ය පිටපත් සහතිකය, මායිම් හා ඔප්පු විස්තර',
    legalTitleTa: 'அரச உரிமைப் பதிவு – முதலாம் அட்டவணை, எல்லைகள் & உறுதிப்பத்திர விவரங்கள்',
    legalTitleEn: 'First Schedule – Certified Gazette Extract, Boundaries & Deed Details for State Registration',
  },
  {
    code: 'SUB_50',
    category: 'sub_section',
    labelSi: '50 වන වගන්තිය – අමාත්‍යාංශ නියමය පිළිබඳ නිවේදනය',
    labelTa: 'பிரிவு 50 – அமைச்சு உத்தரவு அறிவித்தல்',
    labelEn: 'Section 50 – Ministerial Order Notification',
    legalTitleSi: '50 වන වගන්තිය යටතේ ඉඩම් අමාත්‍යාංශ නියමය දැනුම් දීමේ නිවේදනය',
    legalTitleTa: 'பிரிவு 50 இன் கீழ் காணி அமைச்சின் கட்டளை குறித்த அறிவித்தல்',
    legalTitleEn: 'Notification under Section 50 of the Land Acquisition Act',
  },
  {
    code: 'SUB_BI13',
    category: 'sub_section',
    labelSi: 'බි-13 උප වගන්තිය / උප තත්ත්වය අනුව විශේෂ නිවේදනය',
    labelTa: 'படிவம் பி-13 துணைப்பிரிவு நிலை அறிவித்தல்',
    labelEn: 'Form බි-13 Sub-Status Specific Notification',
    legalTitleSi: 'බි-13 ක්‍රියාවලි උප වගන්තිය අනුව නිකුත් කරන නිල නිවේදනය',
    legalTitleTa: 'படிவம் பி-13 துணைப்பிரிவு நடவடிக்கையின் கீழ் வெளியிடப்படும் அறிவித்தல்',
    legalTitleEn: 'Official Notification under Form බි-13 Statutory Sub-Section',
  },

  // =========================================================================
  // 3. Statutory Gazettes (ගැසට් පත්‍ර නිකුත් කිරීම)
  // =========================================================================
  {
    code: 'GAZ_38A_PROVISO',
    category: 'gazette',
    labelSi: 'ගැසට් – 38(අ) අතුරු විධාන ගැසට්පත (හදිසි භුක්තිය)',
    labelTa: 'வர்த்தமானி – 38(அ) அவசர உடைமை விதி வர்த்தமானி',
    labelEn: 'Gazette – Section 38(a) Proviso (Urgent Possession)',
    legalTitleSi: 'ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජයේ ගැසට් පත්‍රය — 38(අ) අතුරු විධාන නියෝගය',
    legalTitleTa: 'இலங்கைச் சனநாயக சோசலிசக் குடியரசு வர்த்தமானி — பிரிவு 38(அ) அவசர விதி கட்டளை',
    legalTitleEn: 'THE GAZETTE OF THE DEMOCRATIC SOCIALIST REPUBLIC OF SRI LANKA — Section 38(a) Proviso Order',
  },
  {
    code: 'GAZ_SEC_5',
    category: 'gazette',
    labelSi: 'ගැසට් – 5 වන වගන්තියේ අත්පත් කර ගැනීමේ ප්‍රකාශ ගැසට්පත',
    labelTa: 'வர்த்தமானி – பிரிவு 5 சுவீகரிப்புப் பிரகடன வர்த்தமானி',
    labelEn: 'Gazette – Section 5 Declaration of Acquisition',
    legalTitleSi: 'ශ්‍රී ලංකා ජනරජයේ ගැසට් පත්‍රය — 5 වැනි වගන්තිය යටතේ ප්‍රකාශය',
    legalTitleTa: 'இலங்கைக் குடியரசு வர்த்தமானி — பிரிவு 5 இன் கீழ் சுவீகரிப்புப் பிரகடனம்',
    legalTitleEn: 'THE GAZETTE OF SRI LANKA — Declaration under Section 5',
  },
  {
    code: 'GAZ_SEC_7',
    category: 'gazette',
    labelSi: 'ගැසට් – 7 වන වගන්තියේ හිමිකම් කැඳවීමේ ගැසට්පත',
    labelTa: 'வர்த்தமானி – பிரிவு 7 உரிமை கோரல் வர்த்தமானி',
    labelEn: 'Gazette – Section 7 Notice Calling for Claims',
    legalTitleSi: 'ශ්‍රී ලංකා ජනරජයේ ගැසට් පත්‍රය — 7 වන වගන්තිය යටතේ හිමිකම් කැඳවීමේ දැන්වීම',
    legalTitleTa: 'இலங்கைக் குடியரசு வர்த்தமானி — பிரிவு 7 இன் கீழ் உரிமை கோரல் அறிவிப்பு',
    legalTitleEn: 'THE GAZETTE OF SRI LANKA — Notice under Section 7',
  },
  {
    code: 'GAZ_SEC_33',
    category: 'gazette',
    labelSi: 'ගැසට් – 33 වන වගන්තියේ ගැසට්පත',
    labelTa: 'வர்த்தமானி – பிரிவு 33 வர்த்தமானி',
    labelEn: 'Gazette – Section 33 Notice / Gazette',
    legalTitleSi: 'ශ්‍රී ලංකා ජනරජයේ ගැසට් පත්‍රය — 33 වන වගන්තිය යටතේ දැන්වීම',
    legalTitleTa: 'இலங்கைக் குடியரசு வர்த்தமானி — பிரிவு 33 இன் கீழ் அறிவிப்பு',
    legalTitleEn: 'THE GAZETTE OF SRI LANKA — Gazette under Section 33',
  },
  {
    code: 'GAZ_SEC_38',
    category: 'gazette',
    labelSi: 'ගැසට් – 38 වන වගන්තියේ පැවරුම් ආඥා ගැසට්පත',
    labelTa: 'வர்த்தமானி – பிரிவு 38 உரித்தாக்கல் கட்டளை வர்த்தமானி',
    labelEn: 'Gazette – Section 38 Vesting Order Gazette',
    legalTitleSi: 'ශ්‍රී ලංකා ජනරජයේ ගැසට් පත්‍රය — 38 වන වගන්තිය යටතේ පැවරුම් ආඥාව',
    legalTitleTa: 'இலங்கைக் குடியரசு வர்த்தமானி — பிரிவு 38 இன் கீழ் உரித்தாக்கல் கட்டளை',
    legalTitleEn: 'THE GAZETTE OF SRI LANKA — Vesting Order under Section 38',
  },
  {
    code: 'GAZ_SEC_50',
    category: 'gazette',
    labelSi: 'ගැසට් – 50 වන වගන්තියේ ගැසට්පත',
    labelTa: 'வர்த்தமானி – பிரிவு 50 வர்த்தமானி',
    labelEn: 'Gazette – Section 50 Gazette',
    legalTitleSi: 'ශ්‍රී ලංකා ජනරජයේ ගැසට් පත්‍රය — 50 වන වගන්තිය යටතේ නියෝගය',
    legalTitleTa: 'இலங்கைக் குடியரசு வர்த்தமானி — பிரிவு 50 இன் கீழ் கட்டளை',
    legalTitleEn: 'THE GAZETTE OF SRI LANKA — Order under Section 50',
  },
  {
    code: 'GAZ_AWASATHU',
    category: 'gazette',
    labelSi: 'ගැසට් – අවසතු කිරීමේ (39අ) ගැසට්පත',
    labelTa: 'வர்த்தமானி – அவசத்து (பிரிவு 39அ) விடுவிப்பு வர்த்தமானி',
    labelEn: 'Gazette – Divesting Order (Awasathu / Sec 39A)',
    legalTitleSi: 'ශ්‍රී ලංකා ජනරජයේ ගැසට් පත්‍රය — 39(අ) වගන්තිය යටතේ අවසතු කිරීමේ ආඥාව',
    legalTitleTa: 'இலங்கைக் குடியரசு வர்த்தமானி — பிரிவு 39(அ) இன் கீழ் அவசத்து விடுவிப்பு கட்டளை',
    legalTitleEn: 'THE GAZETTE OF SRI LANKA — Divesting Order (Awasathu) under Section 39A',
  },
  {
    code: 'GAZ_PRATHYADISHTTA',
    category: 'gazette',
    labelSi: 'ගැසට් – ප්‍රත්‍යාදිෂ්ට කිරීමේ (39) ගැසට්පත',
    labelTa: 'வர்த்தமானி – பிரத்தியாதிஷ்ட (பிரிவு 39) ரத்து வர்த்தமானி',
    labelEn: 'Gazette – Revocation Order (Prathyadishtta / Sec 39)',
    legalTitleSi: 'ශ්‍රී ලංකා ජනරජයේ ගැසට් පත්‍රය — 39 වන වගන්තිය යටතේ ප්‍රත්‍යාදිෂ්ට කිරීමේ ආඥාව',
    legalTitleTa: 'இலங்கைக் குடியரசு வர்த்தமானி — பிரிவு 39 இன் கீழ் பிரத்தியாதிஷ்ட ரத்து கட்டளை',
    legalTitleEn: 'THE GAZETTE OF SRI LANKA — Revocation Order (Prathyadishtta) under Section 39',
  },
];

export function getNoticeOptionLabel(opt: NoticeSectionOption, l: Language): string {
  if (l === 'ta') return opt.labelTa;
  if (l === 'en') return opt.labelEn;
  return opt.labelSi;
}

export function getNoticeOptionLegalTitle(opt: NoticeSectionOption, l: Language): string {
  if (l === 'ta') return opt.legalTitleTa;
  if (l === 'en') return opt.legalTitleEn;
  return opt.legalTitleSi;
}

export function getTranslatedSignatoryBlock(
  signatoryTitle: string | undefined,
  officeSettings: OfficeSettings,
  lang: Language
): string {
  const raw = (signatoryTitle || officeSettings.signatory_default_title || '').trim();
  if (!raw) {
    if (lang === 'ta') return `பிரதேச செயலாளர்,\n${translateDynamicField(officeSettings.district_name || 'මාතර', 'ta')}`;
    if (lang === 'en') return `Divisional Secretary,\n${translateDynamicField(officeSettings.district_name || 'මාතර', 'en')}`;
    return `ප්‍රාදේශීය ලේකම්,\n${officeSettings.district_name || 'මාතර'}`;
  }
  return translateDynamicField(raw, lang);
}

export interface BuildTemplateParams {
  sectionCode: string;
  docLang: DocOutputLanguage;
  subStatusText?: string;
  project?: LandProject;
  parcel?: LandParcel;
  owners: LandPerson[];
  selectedPerson?: LandPerson;
  parcelComps?: LandCompensation[];
  parcelInterests?: LandInterest[];
  totalComp: number;
  letterDate: string;
  officeSettings: OfficeSettings;
  signatoryTitle?: string;
}

function getGeoContext(
  lang: Language,
  officeSettings: OfficeSettings,
  project?: LandProject,
  parcel?: LandParcel
) {
  const tr = (val: string | undefined | null, fallback = '') => {
    const src = (val || '').trim();
    if (!src) return fallback;
    return translateDynamicField(src, lang);
  };

  const rawDistrict = officeSettings.district_name || 'මාතර';
  const district = tr(rawDistrict, lang === 'ta' ? 'மாத்தறை' : lang === 'en' ? 'Matara' : 'මාතර');
  const isSouthern = /matara|galle|hambantota|මාතර|ගාල්ල|හම්බන්තොට|மாத்தறை|காலி|அம்பாந்தோட்டை/i.test(rawDistrict);
  const province = isSouthern
    ? lang === 'ta'
      ? 'தென் மாகாணம்'
      : lang === 'en'
        ? 'Southern Province'
        : 'දකුණු පළාත'
    : lang === 'ta'
      ? 'தொடர்புடைய மாகாணம்'
      : lang === 'en'
        ? 'Relevant Province'
        : 'අදාළ පළාත';

  const officeName =
    lang === 'ta'
      ? tr(officeSettings.office_name_ta || officeSettings.office_name_si || `${district} பிரதேச செயலகம்`)
      : lang === 'en'
        ? tr(officeSettings.office_name_en || officeSettings.office_name_si || `${district} Divisional Secretariat`)
        : officeSettings.office_name_si || `${district} ප්‍රාදේශීය ලේකම් කාර්යාලය`;

  const dsDivisionRaw =
    officeSettings.office_name_si?.replace(/ප්‍රාදේශීය ලේකම් කාර්යාලය/g, '').trim() || `${rawDistrict} කඩවත්සතර`;
  const dsDivision = tr(dsDivisionRaw);

  const gnDiv = tr(parcel?.GnDivision || project?.gn_division, '............................');
  const village = tr(project?.village_name || parcel?.village, '........................');
  const parcelNo = parcel?.parcel_number || parcel?.parcel_id || '................';
  const lotNo = parcel?.lotNo || parcel?.parcel_number || '......';
  const landName = tr(parcel?.land_name, '................................');
  const planNo = tr(parcel?.preliminary_plan_no || parcel?.surveyPlan, '......................');
  const extent = tr(parcel?.land_extent || project?.total_land_extent, '.......................');
  const projTitle = tr(
    project?.project_name,
    lang === 'ta'
      ? 'தொடர்புடைய காணி சுவீகரிப்புத் திட்டம்'
      : lang === 'en'
        ? 'Relevant Land Acquisition Project'
        : '..................................................................'
  );
  const projCode = project?.project_code || parcel?.project_code || '—';
  const rawAgency =
    project?.funding_institution ||
    project?.requesting_institution ||
    (lang === 'ta' ? 'தொடர்புடைய அரச நிறுவனம்' : lang === 'en' ? 'Requesting State Institution' : '..................................');
  const agency = tr(rawAgency);
  const reqAgency = tr(project?.requesting_institution, agency);
  const ministryRef = project?.ministry_reference_number || '................................';
  const acqRef = parcel?.acquisition_reference || project?.acquisition_ref || '……………………';
  const gazetteNo = parcel?.gazette_reference_no || project?.gazette_number || '..........................';

  return {
    province,
    district,
    officeName,
    dsDivision,
    gnDiv,
    village,
    parcelNo,
    lotNo,
    landName,
    planNo,
    extent,
    projTitle,
    projCode,
    agency,
    reqAgency,
    ministryRef,
    acqRef,
    gazetteNo,
  };
}

function findGazetteMeta(project: LandProject | undefined, code: string) {
  if (!project?.gazette_files) return undefined;
  return project.gazette_files.find((g) => g.gazette_type === code);
}

function buildSingleLanguageNoticeBody(
  params: Omit<BuildTemplateParams, 'docLang'> & { lang: Language }
): { subject: string; body: string; recipientName: string; recipientAddress: string } {
  const {
    sectionCode,
    lang,
    subStatusText,
    project,
    parcel,
    owners,
    selectedPerson,
    parcelComps = [],
    parcelInterests = [],
    totalComp,
    letterDate,
    officeSettings,
    signatoryTitle,
  } = params;

  const sectionDef = STATUTORY_NOTICE_SECTIONS.find((s) => s.code === sectionCode) || STATUTORY_NOTICE_SECTIONS[0];
  const geo = getGeoContext(lang, officeSettings, project, parcel);
  const {
    province,
    district,
    officeName,
    dsDivision,
    gnDiv,
    village,
    parcelNo,
    lotNo,
    landName,
    planNo,
    extent,
    projTitle,
    projCode,
    agency,
    reqAgency,
    ministryRef,
    acqRef,
    gazetteNo,
  } = geo;

  const tr = (val: string | undefined | null, fallback = '') => {
    const src = (val || '').trim();
    if (!src) return fallback;
    return translateDynamicField(src, lang);
  };

  const signatoryBlock = getTranslatedSignatoryBlock(signatoryTitle, officeSettings, lang);

  const targetOwners = selectedPerson ? [selectedPerson] : owners;
  const recipientName = tr(
    selectedPerson?.person_name || owners[0]?.person_name,
    lang === 'ta'
      ? `${gnDiv} பிரிவு உரிமையாளர்கள்`
      : lang === 'en'
        ? `Claimants / Landowners of ${gnDiv} GN Division`
        : `${gnDiv} ග්‍රාම නිලධාරී වසමේ අදාළ හිමිකම්කරුවන් වෙත`
  );
  const recipientAddress = tr(
    selectedPerson?.address || owners[0]?.address,
    `${village}, ${gnDiv},\n${officeName}.`
  );

  const northB = tr(parcel?.boundary_north, '...........................................................................');
  const eastB = tr(parcel?.boundary_east, '...........................................................................');
  const southB = tr(parcel?.boundary_south, '...........................................................................');
  const westB = tr(parcel?.boundary_west, '...........................................................................');

  const boundariesBlock =
    lang === 'ta'
      ? `  வடக்கு  :- ${northB}\n  கிழக்கு  :- ${eastB}\n  தெற்கு  :- ${southB}\n  மேற்கு  :- ${westB}`
      : lang === 'en'
        ? `  North :- ${northB}\n  East  :- ${eastB}\n  South :- ${southB}\n  West  :- ${westB}`
        : `  උතුරට      :- ${northB}\n  නැගෙනහිරට :- ${eastB}\n  දකුණට      :- ${southB}\n  බටහිරට     :- ${westB}`;

  const ownersListText =
    targetOwners.length > 0
      ? targetOwners
          .map((o, idx) => {
            const oName = tr(o.person_name);
            const oAddr = tr(
              o.address,
              lang === 'ta' ? 'கோப்பில் உள்ள முகவரி' : lang === 'en' ? 'Address as per file' : 'ලිපිනය ගොනුවේ පරිදි'
            );
            return `  ${idx + 1}. ${oName} | NIC: ${o.nic_number || '—'} | ${formatOptionByLang(
              o.ownership_type,
              OWNERSHIP_TYPE_OPTIONS,
              lang
            )}${o.ownership_share ? ` (${o.ownership_share})` : ''} | ${oAddr}${
              o.contact_number ? ` | Tel: ${o.contact_number}` : ''
            }`;
          })
          .join('\n')
      : lang === 'ta'
        ? '  • உரிமை விசாரணையில் உறுதிப்படுத்தப்படும்.'
        : lang === 'en'
          ? '  • Claimants to be verified at title inquiry.'
          : '  • ......................................... | ..............................................';

  const projectGazettesList =
    project?.gazette_files && project.gazette_files.length > 0
      ? project.gazette_files
          .map((g, idx) => {
            const cat = GAZETTE_CATEGORY_OPTIONS.find((c) => c.code === g.gazette_type);
            const catLabel = cat ? (lang === 'ta' ? cat.ta : lang === 'en' ? cat.en : cat.si) : tr(g.name);
            return `  ${idx + 1}. ${catLabel} — ${g.gazette_no ? `#${g.gazette_no}` : tr(g.name)}${
              g.gazette_date ? ` (${g.gazette_date})` : ''
            }`;
          })
          .join('\n')
      : '';

  const scheduleLines =
    lang === 'ta'
      ? [
          `திட்டம்               : ${projTitle} (${projCode})`,
          `விண்ணப்ப நிறுவனம்     : ${reqAgency}${agency !== reqAgency ? ` (நிதி: ${agency})` : ''}`,
          `சுவீகரிப்பு குறிப்பு   : ${acqRef}`,
          `அமைச்சு குறிப்பு       : ${ministryRef}`,
          `வர்த்தமானி இல.        : ${gazetteNo}`,
          `கிராமம் / கி.சே. பிரிவு : ${village} / ${gnDiv}`,
          `காணித் துண்டு / லொட்   : ${parcelNo} (Lot: ${lotNo} - ${landName})`,
          `ஆரம்ப வரைபட இல. (PP) : ${planNo}`,
          `காணி அளவு             : ${extent}`,
        ]
      : lang === 'en'
        ? [
            `Project               : ${projTitle} (${projCode})`,
            `Requesting Agency     : ${reqAgency}${agency !== reqAgency ? ` (Funding: ${agency})` : ''}`,
            `Acquisition Reference : ${acqRef}`,
            `Ministry Reference    : ${ministryRef}`,
            `Gazette Number        : ${gazetteNo}`,
            `Village / GN Division : ${village} / ${gnDiv}`,
            `Parcel / Lot No.      : ${parcelNo} (Lot: ${lotNo} - ${landName})`,
            `Plan No. (PP / Survey): ${planNo}`,
            `Land Extent           : ${extent}`,
          ]
        : [
            `ව්‍යාපෘතිය            : ${projTitle} (${projCode})`,
            `ඉල්ලුම්කාර ආයතනය    : ${reqAgency}${agency !== reqAgency ? ` (ප්‍රතිපාදන: ${agency})` : ''}`,
            `අත්පත් යොමු අංකය     : ${acqRef}`,
            `අමාත්‍යාංශ යොමුව      : ${ministryRef}`,
            `ගැසට් අංකය           : ${gazetteNo}`,
            `ගම / ග්‍රා.නි. වසම     : ${village} / ${gnDiv}`,
            `බිම් කොටස් / කැබලි අංකය: ${parcelNo} (ලොට්: ${lotNo} - ${landName})`,
            `පිඹුරු අංකය (PP/Plan)  : ${planNo}`,
            `භූමි ප්‍රමාණය           : ${extent}`,
          ];

  const commonSchedule = `${scheduleLines.filter(Boolean).join('\n')}\n${boundariesBlock}`;

  const signatureFooter =
    lang === 'ta'
      ? `\n${letterDate} அன்று, ${officeName} இல்.\n\n............................................\n${signatoryBlock}`
      : lang === 'en'
        ? `\nGiven at ${officeName} on ${letterDate}.\n\n............................................\n${signatoryBlock}`
        : `\n${letterDate} දින,\n${officeName} දීය.\n\n............................................\n${signatoryBlock}`;

  // =========================================================================
  // 1. SECTION 2 & SUB 2(2) — Authentic Form
  // =========================================================================
  if (sectionCode === 'SEC_2' || sectionCode === 'SUB_2_2') {
    if (lang === 'si') {
      const heading =
        sectionCode === 'SUB_2_2'
          ? '1964 අංක 28 දරණ ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය)\n2(1) / 2(2) උප වගන්ති යටතේ දැන්වීමයි.'
          : '1964 අංක 28 දරණ ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය)\n2 වැනි වගන්තිය යටතේ දැන්වීමයි.';
      const body = [
        heading,
        '',
        `මගේ යොමු අංකය : ${acqRef}`,
        `ඉඩම් අමාත්‍යාංශයේ යොමු අංකය : ${ministryRef}`,
        '',
        `1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතෙහි (460 වැනි පරිච්ඡේදය) දෙවැනි වගන්තියෙහි පළමුවැනි උප වගන්තිය යටතේ කෘෂිකර්ම, පශු සම්පත්, ඉඩම් සහ වාරිමාර්ග අමාත්‍යවරයා විසින් මට කරන ලද නියමය පරිදි, මෙහි පහත විස්තර කර තිබෙන ප්‍රදේශයන්හි පිහිටි ඉඩමක් මහජන කාර්යයක් සඳහා උවමනා වී තිබෙන බව එකී වගන්තියේ දෙවෙනි උප වගන්තියේ ප්‍රකාර මෙයින් මහජනයාට දැනුම් දෙමි.`,
        '',
        `ඉහත කී ප්‍රදේශයේ විස්තරය:`,
        `${province} පළාතේ, ${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ අංක ${gnDiv} ග්‍රාම නිලධාරි වසමට අයත් ${village} ගමේ පිහිටි ${landName} නැමැති ඉඩමෙහි, ${extent} ක පමණ බිම් ප්‍රමාණය "${projTitle}" (${reqAgency}) කාර්යය සඳහා ඉඩම් අත්කර ගැනීමට යෝජිතය.`,
        '',
        `හිමිකරු / හිමිකම්කරුවන්:`,
        ownersListText,
        '',
        `තවද, ඉහත කී ප්‍රදේශයන්හි ඕනෑම ඉඩමකට තමන්ට අවශ්‍ය යැයි සෑහෙන පමණ මිනිසුන් ද, භාණ්ඩෝපකරණ ද, රථවාහන සහ සතුන් ද රැගෙන ඇතුළු වී -`,
        `(අ) එම ඉඩම මැනීමට සහ එහි මට්ටම ගැනීමට ද,`,
        `(ආ) එම ඉඩමෙහි යටිපස හෑරීමට ද,`,
        `(ඇ) එම ඉඩමෙහි මායිම් සහ එහි කිරීමට අදහස් කර සිටින කාර්යයක සීමා දැක්වීමට ද,`,
        `(ඈ) එබඳු මට්ටම්, මායිම් සීමා, ලකුණු තැබීමෙන් සහ අගල් කැපීමෙන් සලකුණු කිරීමට ද,`,
        `(ඉ) එම ඉඩමේ එකලට තිබෙන අස්වැන්නක, වැටක හෝ කැලෑවක කොටසක් කපා ඉවත් නොකොට එහි මැනීම සම්පූර්ණ කිරීමට හෝ මට්ටම් ගැනීමට හෝ මායිම් හෝ සීමා සලකුණු කිරීමට හෝ නොහැකි නම්, එය කපා ඉවත් කිරීමට ද,`,
        `(ඊ) එකී ප්‍රදේශයෙහි ඉඩමක් උවමනා වූ මහජන කාර්යය සඳහා, එම ඉඩම යෝග්‍යදැයි දැනගැනීම පිණිස අවශ්‍ය වන අනිකුත් සියලුම කාර්යයන් කිරීමට ද,`,
        `${district} මැනුම් අධිකාරිට හෝ ඔහු විසින් ලියා දෙනු ලබන නියමයන් අනුව ක්‍රියා කරන අන්කිසි නිලධාරියෙකුට හෝ මෙයින් බලය පවරමි.`,
        sectionCode === 'SUB_2_2'
          ? `\n(2(2) උප වගන්තිය ප්‍රකාරව ග්‍රාම නිලධාරි වසමේ ප්‍රසිද්ධ ස්ථානවල ප්‍රදර්ශනය කර ප්‍රදර්ශන වාර්තාව නියමිත දිනට ඉදිරිපත් කරන්න.)`
          : '',
        signatureFooter,
      ]
        .filter(Boolean)
        .join('\n');
      return { subject: `${getNoticeOptionLegalTitle(sectionDef, 'si')} — ${parcelNo}`, body, recipientName, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          '',
          `எனது குறிப்பு இல.: ${acqRef} | அமைச்சின் குறிப்பு இல.: ${ministryRef}`,
          '',
          `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் (திருத்தப்பட்ட அத்தியாயம் 460) பிரிவு 2(1) இன் கீழ் விவசாய, கால்நடை, காணி மற்றும் நீர்ப்பாசன அமைச்சரினால் எனக்கு இடப்பட்ட பணிப்புரைக்கமைய, கீழ்வரும் பிரதேசத்தில் உள்ள காணி பொதுத் தேவைக்காக தேவைப்படுகின்றது எனப் பிரிவு 2(2) இன் பிரகாரம் பொதுமக்களுக்கு இத்தால் அறிவிக்கின்றேன்.`,
          '',
          `மேற்படி பிரதேச விவரம்:`,
          `${province}, ${district} மாவட்டம், ${dsDivision} பிரதேச செயலாளர் பிரிவு, ${gnDiv} கிராம சேவையாளர் பிரிவுக்குட்பட்ட ${village} கிராமத்தில் அமைந்துள்ள ${landName} எனும் காணியில் ${extent} பரப்பளவு "${projTitle}" (${reqAgency}) தேவைக்காக சுவீகரிக்க உத்தேசிக்கப்பட்டுள்ளது.`,
          '',
          `உரிமையாளர்கள்:\n${ownersListText}`,
          '',
          `மேலும், குறித்த காணியில் அளவைப் பணியாளர்கள், உபகரணங்கள் மற்றும் வாகனங்களுடன் பிரவேசித்து:`,
          `(அ) காணியை அளவிடுதல் மற்றும் மட்டமெடுத்தல்,`,
          `(ஆ) நிலத்தடிப் பரிசோதனை செய்தல்,`,
          `(இ) எல்லைகள் மற்றும் திட்ட வரையறைகளைக் குறித்தல்,`,
          `(ஈ) எல்லைக் கற்கள் மற்றும் குறிகளை இடுதல்,`,
          `(உ) அளவைக்குத் தடையான பயிர்கள்/வேலி/பற்றைகளை அகற்றுதல்,`,
          `(ஊ) பொதுத் தேவைக்குக் காணி பொருத்தமானதா எனக் கண்டறியும் ஏனைய பணிகளை மேற்கொள்ளல் ஆகியவற்றுக்கு ${district} நில அளவை அத்தியட்சகருக்கு அதிகாரம் அளிக்கின்றேன்.`,
          signatureFooter,
        ].join('\n'),
        recipientName,
        recipientAddress,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        '',
        `My Reference: ${acqRef} | Ministry Reference: ${ministryRef}`,
        '',
        `By direction of the Minister of Agriculture, Livestock, Lands and Irrigation under Sub-Section 2(1) of the Land Acquisition Act (Chapter 460, as amended), notice is hereby given under Sub-Section 2(2) that the land described below is required for a public purpose (${projTitle}).`,
        '',
        `Description of Area:`,
        `${extent} of the land called "${landName}" situated in ${village} village within ${gnDiv} Grama Niladhari Division of ${dsDivision} Divisional Secretary's Division, ${district} District, ${province}, proposed to be acquired for "${projTitle}" (${reqAgency}).`,
        '',
        `Claimant / Landowner(s):\n${ownersListText}`,
        '',
        `And I hereby authorize the Superintendent of Surveys, ${district}, or any officer acting under his written directions to enter upon the said land with necessary staff, instruments, and vehicles to:`,
        `(a) survey and take levels of the land;`,
        `(b) dig or bore into the sub-soil;`,
        `(c) set out boundaries and intended lines of work;`,
        `(d) mark levels, boundaries, and lines by placing marks and cutting trenches;`,
        `(e) cut down and clear away any standing crop, fence, or jungle where necessary to complete survey; and`,
        `(f) do all other acts necessary to ascertain whether the land is adapted for the public purpose.`,
        signatureFooter,
      ].join('\n'),
      recipientName,
      recipientAddress,
    };
  }

  // =========================================================================
  // 2. SECTION 4 & SUB 4(1)/4(3) — Authentic Form
  // =========================================================================
  if (sectionCode === 'SEC_4' || sectionCode === 'SUB_4_1') {
    if (lang === 'si') {
      const body = [
        `1964 අංක 28 දරණ ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය)`,
        `4 වෙනි වගන්තිය යටතේ දැන්වීමයි`,
        '',
        `1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය) 4 වෙනි වගන්තිය (3) වැනි උප වගන්තිය අනුව පූර්වෝක්ත ඉඩම් අයිතිකරුට හෝ අයිතිකරුවන්ට දැන්වීමට හා ඒ ඉඩමෙහි හෝ තදාසන්න ප්‍රකට තැන්වල එය ප්‍රදර්ශනය කිරීමට කටයුතු සැලැස්වීමට ගරු කෘෂිකර්ම, පශු සම්පත්, ඉඩම් සහ වාරිමාර්ග අමාත්‍යවරයා විසින් යථා පරිදි නියම කරනු ලැබේ.`,
        '',
        `මහජන කාර්යයක් සඳහා පහත සඳහන් ඉඩම් අත්කර ගැනීමට ආණ්ඩුව අදහස් කරන බවත්, ඒ වගන්තියෙන් නියමිත පරිදි මම ඔබට මෙයින් දන්වමි.`,
        '',
        `${province} පළාතේ, ${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ, අංක ${gnDiv} ග්‍රාම නිලධාරි වසමේ, ${village} ගමේ පිහිටි, ${landName} නමැති ඉඩමෙන් ${extent} ක් පමණ වූ බිම් ප්‍රමාණයක් ${reqAgency} හි යොමු අංක ${ministryRef} මෙහෙයවන "${projTitle}" (අත්පත් අරමුණ) සඳහා ඉඩම් අත්කර ගැනීමට යෝජිතය.`,
        '',
        `කැබලි අංකය        බිම් ප්‍රමාණය`,
        `${lotNo} (${parcelNo})        ${extent}`,
        '',
        `හිමිකම් කියන්නන්ගේ නම් සහ ලිපිනය:`,
        ownersListText,
        '',
        `වර්තමාන භුක්තිය (අවශ්‍ය නම්):`,
        `  නම: ${tr(targetOwners[0]?.person_name, '.........................................')}   ලිපිනය: ${tr(targetOwners[0]?.address, '..............................................')}`,
        '',
        `යෝජනා කර ඇති මෙම ඉඩම අත්කර ගැනීම සම්බන්ධයෙන් ඊට සම්බන්ධතාවයක් ඇති තැනැත්තන්ගේ යම් විරෝධතාවයක් තිබේ නම් එය .............................. වන දිනට ප්‍රථමයෙන් .................................................. (ඉල්ලුම්කාර අමාත්‍යාංශයේ නම) ලේකම් වෙත ලියාපදිංචි තැපෑලෙන් ලියා යැවිය යුතුය. එසේ ලියා යවන ලියුමෙහි අමාත්‍යාංශයේ ${ministryRef} නමැති යොමු අංකය සම්බන්ධයෙන් යැයි සඳහන් කළ යුතුය.`,
        '',
        `ලිපි යොමු කළ යුතු ලිපිනය -`,
        `ලේකම්,`,
        `${reqAgency},`,
        `.............................................`,
        signatureFooter,
      ].join('\n');
      return { subject: `${getNoticeOptionLegalTitle(sectionDef, 'si')} — ${parcelNo}`, body, recipientName, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          '',
          `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 4(3) இன் பிரகாரம், ${province}, ${district} மாவட்டம், ${dsDivision} பிரதேச செயலாளர் பிரிவு, ${gnDiv} கிரா.சே. பிரிவு, ${village} கிராமத்தில் அமைந்துள்ள "${landName}" எனும் காணியில் ${extent} பரப்பளவு "${projTitle}" (${reqAgency}, குறிப்பு: ${ministryRef}) தேவைக்காக சுவீகரிக்க உத்தேசிக்கப்பட்டுள்ளது என இத்தால் அறியத்தருகின்றேன்.`,
          '',
          `துண்டு இல.: ${lotNo} (${parcelNo})   |   பரப்பளவு: ${extent}`,
          '',
          `உரிமை கோருபவர்கள்:\n${ownersListText}`,
          '',
          `இக்காணி சுவீகரிப்பு தொடர்பாக ஏதேனும் ஆட்சேபனை இருப்பின், ...................... திகதிக்கு முன்னதாக சம்பந்தப்பட்ட அமைச்சின் செயலாளருக்கு (${ministryRef} குறிப்பைக் குறிப்பிட்டு) பதிவுத் தபாலில் அனுப்பி வைக்கவும்.`,
          signatureFooter,
        ].join('\n'),
        recipientName,
        recipientAddress,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        '',
        `Notice is hereby given pursuant to Sub-Section 4(3) of the Land Acquisition Act (Chapter 460) that the Government intends to acquire ${extent} of the land called "${landName}" situated at ${village} (${gnDiv} GN Division), ${dsDivision}, ${district}, ${province} for "${projTitle}" moved by ${reqAgency} (Ref: ${ministryRef}).`,
        '',
        `Lot No.: ${lotNo} (${parcelNo})   |   Land Extent: ${extent}`,
        '',
        `Claimants & Addresses:\n${ownersListText}`,
        '',
        `Any person interested who has any objection to the proposed acquisition should submit written objections by registered post to the Secretary of the requesting Ministry on or before ......................, quoting Ministry Reference ${ministryRef}.`,
        signatureFooter,
      ].join('\n'),
      recipientName,
      recipientAddress,
    };
  }

  // =========================================================================
  // 3. SECTION 5 & GAZETTE 5 — Authentic Declaration Form
  // =========================================================================
  if (sectionCode === 'SEC_5' || sectionCode === 'GAZ_SEC_5') {
    const gaz5 = findGazetteMeta(project, 'sec_5');
    if (lang === 'si') {
      const body = [
        `1964 අංක 28 දරණ ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය)`,
        `5 වැනි වගන්තිය යටතේ ප්‍රකාශය`,
        '',
        `මෙහි පහත විස්තර කරනු ලැබූ ඉඩම, "${projTitle}" (${reqAgency}) සඳහා අවශ්‍ය බවත් එය ඉඩම් අත්කර ගැනීමේ පනතේ විධිවිධාන යටතේ අත්කර ගනු ලබන බවත්, ඉඩම් අත්කර ගැනීමේ පනතේ 5 වැනි වගන්තියේ (1) උප වගන්තිය යටතේ ඉඩම් අමාත්‍යතුමා වන මම මෙයින් ප්‍රකාශ කරමි.`,
        '',
        `ඉඩමේ විස්තරය:`,
        `${province} පළාතේ, ${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ, අංක ${gnDiv} ග්‍රාම නිලධාරි වසමට අයත් ${village} ගමේ පිහිටි, සර්වේයර් ජනරාල්ගේ අංක ${planNo} හා ........................ දිනැති ප්‍රගමන අනුරේඛනයේ පහත සඳහන් ඉඩම් කැබැල්ලට මායිම්:`,
        '',
        `01. කැබලි අංක ${lotNo} - ඉඩමේ නම :- ${landName} – ප්‍රමාණය ${extent} ක් පමණ`,
        boundariesBlock,
        gaz5?.gazette_no ? `\nගැසට් අංකය: ${gaz5.gazette_no} (${gaz5.gazette_date || letterDate})` : '',
        '',
        `..........................................`,
        `ඉඩම් අමාත්‍ය`,
        '',
        `මගේ අංකය : ${ministryRef !== '................................' ? ministryRef : acqRef}`,
        `ඉඩම් අමාත්‍යාංශය, මිහිකත මැඳුර, රජමල්වත්ත පාර, බත්තරමුල්ල.`,
        `${letterDate} දින`,
      ]
        .filter(Boolean)
        .join('\n');
      return { subject: `${getNoticeOptionLegalTitle(sectionDef, 'si')} — ${parcelNo}`, body, recipientName, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          '',
          `கீழ்வரும் காணி "${projTitle}" (${reqAgency}) பொதுத் தேவைக்காக அவசியமானது எனவும் காணி சுவீகரிப்புச் சட்டத்தின் விதிகளின் கீழ் சுவீகரிக்கப்படும் எனவும் பிரிவு 5(1) இன் கீழ் காணி அமைச்சரினால் இத்தால் பிரகடனப்படுத்தப்படுகிறது.`,
          '',
          `காணி விவரம்:`,
          `${province}, ${district} மாவட்டம், ${dsDivision} பிரதேச செயலகப் பிரிவு, ${gnDiv} கிரா.சே. பிரிவு, ${village} கிராமத்தில் உள்ள வரைபட இல. ${planNo} இல் காட்டப்பட்டுள்ள:`,
          `01. துண்டு இல. ${lotNo} - காணியின் பெயர்: ${landName} – பரப்பளவு: ${extent}`,
          boundariesBlock,
          '',
          `காணி அமைச்சர் | எனது இல.: ${ministryRef !== '................................' ? ministryRef : acqRef}`,
          `காணி அமைச்சு, மிகிகத மெதுர, ரஜமல்வத்தை வீதி, பத்தரமுல்லை. (${letterDate})`,
        ].join('\n'),
        recipientName,
        recipientAddress,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        '',
        `Whereas the land described below is needed for "${projTitle}" (${reqAgency}), it is hereby declared under Sub-Section 5(1) of the Land Acquisition Act (Chapter 460) that the said land should be acquired.`,
        '',
        `Schedule of Land:`,
        `Situated at ${village} (${gnDiv} GN Division), ${dsDivision}, ${district} District, ${province}, depicted in Advance Tracing / Plan No. ${planNo}:`,
        `01. Lot No. ${lotNo} - Land Name: ${landName} – Extent: ${extent}`,
        boundariesBlock,
        '',
        `Minister of Lands | My Ref: ${ministryRef !== '................................' ? ministryRef : acqRef}`,
        `Ministry of Lands, "Mihikatha Medura", Rajamalwatta Road, Battaramulla. (${letterDate})`,
      ].join('\n'),
      recipientName,
      recipientAddress,
    };
  }

  // =========================================================================
  // 4. SUB_6_SURVEY_REQ — Authentic Survey Requisition Form (Items 01-13)
  // =========================================================================
  if (sectionCode === 'SUB_6_SURVEY_REQ') {
    if (lang === 'si') {
      const body = [
        `ලිපිගොනු අංකය    : ${acqRef}`,
        `මැනුම් ඉල්ලීම් අංකය : ${planNo !== '......................' ? planNo : '....................'}`,
        `${officeName}`,
        '',
        `ජ්‍යෙෂ්ඨ මිනින්දෝරු අධිකාරී,`,
        `දිස්ත්‍රික් මිනින්දෝරු කාර්යාලය, ${district}.`,
        '',
        `මැනීමට කරනු ලබන ඉල්ලීම.`,
        `------------------------------------------------------------------`,
        `01. දිස්ත්‍රික්කය                      : ${district}`,
        `02. ප්‍රාදේශීය ලේකම් කොට්ඨාසය        : ${dsDivision}`,
        `03. පත්තුව හෝ සුළු කොට්ඨාසය         : ${district} වැල්ලබඩපත්තුව සහ කඩවත්සතර`,
        `04. ග්‍රාම නිලධාරී කොට්ඨාසය           : ${gnDiv}`,
        `05. ගම                              : ${village}`,
        `06. ඉඩමේ නම                       : ${landName}`,
        `07. ඉඩමේ ප්‍රමාණය                   : ${extent}`,
        `08. ඉඩමේ විස්තරය (මූකලානක්/ඉඩමක්/හේනක්ද යන වග): ${landName} (බිම් කොටස් අංක: ${parcelNo})`,
        `09. කලින් ඉඩම මැන තිබේ නම්, ඊට හෝ යාබද කට්ටිවලට හෝ දම්වැල් 16 සිතියම් කොළයට ඇති සම්බන්ධය: ${planNo}`,
        `10. පාරේ වූ සැතපුම් කණුව, නගරය, මංසන්ධිය, තානායම, වතු යන මේවාට ඇති දුර හා පිහිටීම සොයා ගැනීමට තොරතුරු: ${village} (${gnDiv})`,
        `11. ඉඩමේ මායිම් පෙන්විය හැකි නිලධාරියාගේ හෝ වෙන කෙනෙකුගේ නම හෝ තොරතුරු: ග්‍රාම නිලධාරී (${gnDiv}) - දුරකථන අංකය : ..................`,
        `12. උවමනා කරන මැනීම පිළිබඳව විස්තර (අවශ්‍ය උපදෙස් සහිතව): ${projTitle} සඳහා මූලික පිඹුර / අවසන් පිඹුර සකස් කිරීම (කැබලි අංක ${lotNo})`,
        `13. මැනීම උවමනා වීමට හේතුව        : ${projTitle} (${reqAgency}) - ඉඩම් අත්පත් කර ගැනීම`,
        `------------------------------------------------------------------`,
        `සර්වේ ජනරාල්ගේ ප්‍රයෝජනය පිණිසයි.`,
        signatureFooter,
        `\nපිටපත : ග්‍රාම නිලධාරී (${gnDiv}) - මැනීම් කරන අවස්ථාවට සහභාගි වීම සඳහා`,
      ].join('\n');
      return { subject: `මැනීමට කරනු ලබන ඉල්ලීම — ${parcelNo}`, body, recipientName: 'ජ්‍යෙෂ්ඨ මිනින්දෝරු අධිකාරී', recipientAddress: `දිස්ත්‍රික් මිනින්දෝරු කාර්යාලය, ${district}.` };
    }
    if (lang === 'ta') {
      return {
        subject: `நில அளவைக் கோரிக்கை (Items 01-13) — ${parcelNo}`,
        body: [
          `கோப்பு இல.: ${acqRef} | அளவைக் கோரிக்கை இல.: ${planNo}`,
          `சிரேஷ்ட நில அளவை அத்தியட்சகர், மாவட்ட நில அளவை அலுவலகம், ${district}.`,
          `\nநில அளவைக்கான விண்ணப்பம் (Items 01–13):`,
          `01. மாவட்டம்: ${district}`,
          `02. பிரதேச செயலகப் பிரிவு: ${dsDivision}`,
          `04. கிராம சேவையாளர் பிரிவு: ${gnDiv} | 05. கிராமம்: ${village}`,
          `06. காணியின் பெயர்: ${landName} | 07. பரப்பளவு: ${extent}`,
          `08. காணி விவரம்: ${landName} (${parcelNo}) | 09. வரைபடத் தொடர்பு: ${planNo}`,
          `11. எல்லை காட்டுநர்: கிராம சேவையாளர் (${gnDiv})`,
          `12. தேவைப்படும் அளவை: ${projTitle} (துண்டு இல. ${lotNo})`,
          `13. அளவைக்கான காரணம்: காணி சுவீகரிப்பு (${reqAgency})`,
          signatureFooter,
          `\nபிரதி: கிராம சேவையாளர் (${gnDiv}) - அளவீட்டின் போது கலந்துகொள்ள.`,
        ].join('\n'),
        recipientName: 'சிரேஷ்ட நில அளவை அத்தியட்சகர்',
        recipientAddress: `மாவட்ட நில அளவை அலுவலகம், ${district}.`,
      };
    }
    return {
      subject: `Requisition for Land Survey (Items 01–13) — ${parcelNo}`,
      body: [
        `File No.: ${acqRef} | Survey Request No.: ${planNo}`,
        `Senior Superintendent of Surveys, District Survey Office, ${district}.`,
        `\nREQUISITION FOR SURVEY (Items 01–13):`,
        `01. District: ${district}`,
        `02. Divisional Secretary's Division: ${dsDivision}`,
        `04. GN Division: ${gnDiv} | 05. Village: ${village}`,
        `06. Name of Land: ${landName} | 07. Extent: ${extent}`,
        `08. Description of Land: ${landName} (Parcel ${parcelNo})`,
        `09. Link to Prior Plan / 16-Chain Sheet: ${planNo}`,
        `11. Officer to Show Boundaries: Grama Niladhari (${gnDiv})`,
        `12. Survey Particulars: Preparation of PP/Survey Plan for ${projTitle} (Lot ${lotNo})`,
        `13. Reason for Survey: Land Acquisition for ${reqAgency}`,
        signatureFooter,
        `\nCopy to: Grama Niladhari (${gnDiv}) – To attend during survey inspection.`,
      ].join('\n'),
      recipientName: 'Senior Superintendent of Surveys',
      recipientAddress: `District Survey Office, ${district}.`,
    };
  }

  // =========================================================================
  // 5. SECTION 7 & GAZETTE 7 — Authentic Form
  // =========================================================================
  if (sectionCode === 'SEC_7' || sectionCode === 'GAZ_SEC_7') {
    const gaz7 = findGazetteMeta(project, 'sec_7');
    if (lang === 'si') {
      const body = [
        `අත්කර ගැනීමේ පනත (460 වන පරිච්ඡේදය)`,
        `7 වන වගන්තිය යටතේ දැන්වීම.`,
        '',
        `යොමු අංකය - ${acqRef}`,
        `ඉඩම් අමාත්‍යාංශයේ යොමු අංකය - ${ministryRef}`,
        gaz7?.gazette_no ? `7 වගන්ති ගැසට් අංකය - ${gaz7.gazette_no} (${gaz7.gazette_date || letterDate})` : '',
        '',
        `මහජන කටයුත්තක් සඳහා අවශ්‍ය පහත දැක්වෙන ඉඩම/පරවශතාව ලබා ගැනීමට ආණ්ඩුව අදහස් කරන බැවින්, 1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ 7 වැනි වගන්තියේ (1) වැනි උප වගන්තිය යටතේ මෙයින් දැනුම් දී සිටිමි.`,
        '',
        `${province} පළාතේ, ${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ, ${gnDiv} ග්‍රාම නිලධාරි වසමට අයත් ${village} ගමේ අංක ${planNo} මූලික පිඹුරේ / කැඩැස්තර සිතියමේ කැබලි අංක ${lotNo} ලෙස සඳහන් ඉඩම/ඉඩම් "${projTitle}" (අත්පත් අරමුණ) සඳහා අත්කර ගෙන තිබේ.`,
        '',
        `උපලේඛණය`,
        `01. කැබලි අංකය            - ${lotNo} (${parcelNo})`,
        `    ඉඩමේ නම               - ${landName}`,
        `    ඉඩමේ ප්‍රමාණය           - ${extent}`,
        `    ඉඩමේ විස්තරය           - ${projTitle}`,
        boundariesBlock,
        `    ඉඩමේ මුල් හිමිකම කියන්නා -\n${ownersListText}`,
        '',
        `ඉහත සඳහන් ඉඩමට / පරවශතාවයට හිමිකම් අයිතිවාසිකම් හෝ වෙනත් සම්බන්ධකම් කියා සිටින සියලුදෙනාම තම තමන් හෝ ඔවුන්ගේ ලියවිලිවලින් බලයලත් අයවලුන් හෝ ......................... වැනි දින පෙ.ව ............. ට ${officeName} දී මා සම්මුඛ විය යුතුය.`,
        '',
        `තවද, ......................... වන දින මත්තෙන් ඒ ඉඩම / ඉඩම් සම්බන්ධයෙන් ඔවුන්ගේ අයිතිවාසිකම්වල ස්වභාවයත් එකී ඉඩම / පරවශතාව ලබා ගැනීම ගැන වන්දි ඉල්ලීමට ඇති කරුණු පිළිබඳ විස්තරත් වන්දි මුදල හා මුදල් ගණන් බැලූ හැටිත් මා වෙත පිටපත් 02 ක් සහිත වූ ලියවිල්ලකින් දැනුම් දිය යුතුයි.`,
        signatureFooter,
      ]
        .filter(Boolean)
        .join('\n');
      return { subject: `${getNoticeOptionLegalTitle(sectionDef, 'si')} — ${parcelNo}`, body, recipientName, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          '',
          `குறிப்பு இல.: ${acqRef} | அமைச்சின் குறிப்பு: ${ministryRef}`,
          `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 7(1) இன் கீழ் கீழ்வரும் காணி பொதுத் தேவைக்காக சுவீகரிக்கப்படுகின்றது என அறிவிக்கப்படுகிறது.`,
          '',
          `அட்டவணை:\n${commonSchedule}`,
          '',
          `உரிமை கோருபவர்கள்:\n${ownersListText}`,
          '',
          `குறித்த காணியில் உரிமை கோரும் அனைவரும் ...................... அன்று மு.ப. ........ மணிக்கு ${officeName} இல் சமூகமளித்து, தமது உரிமை விவரம் மற்றும் நட்டஈட்டுக் கோரிக்கையினை 02 பிரதிகளில் எழுத்துமூலம் சமர்ப்பிக்க வேண்டும்.`,
          signatureFooter,
        ].join('\n'),
        recipientName,
        recipientAddress,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        '',
        `Reference: ${acqRef} | Ministry Reference: ${ministryRef}`,
        `Notice is hereby given under Sub-Section 7(1) of the Land Acquisition Act (Chapter 460) that the land described below is intended to be acquired for a public purpose (${projTitle}).`,
        '',
        `SCHEDULE:\n${commonSchedule}`,
        '',
        `Claimants:\n${ownersListText}`,
        '',
        `All persons claiming any right, title, or interest in the said land are required to appear before me at ${officeName} on .................... at ...... a.m., and to submit written claims in duplicate setting forth the nature of their interests and particulars of compensation claimed.`,
        signatureFooter,
      ].join('\n'),
      recipientName,
      recipientAddress,
    };
  }

  // =========================================================================
  // 6. SECTION 9 & SUB 9(1) — Authentic Summons Letter + Checklist 01-10
  // =========================================================================
  if (sectionCode === 'SEC_9' || sectionCode === 'SUB_9_1') {
    if (lang === 'si') {
      const body = [
        `1964 අංක 28 දරණ ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය)`,
        `9 පරීක්ෂණය යටතේ කැඳවීම් ලිපිය.`,
        '',
        `මගේ අංකය : ${acqRef}`,
        '',
        `${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ, ${gnDiv} වසමේ, ${village} ගමේ පිහිටි සර්වේයර් ජනරාල්ගේ අංක ${planNo} මූලික පිඹුරේ දැක්වෙන පහත සඳහන් කැබැල්ල / කැබලි:`,
        '',
        `හිමිකරුගේ නම හා ලිපිනය   |   කැබලි අංකය   |   ඉඩමේ නම   |   ඉඩමේ ප්‍රමාණය`,
        `${targetOwners.map((o) => `${tr(o.person_name)} (${tr(o.address, '—')})`).join(', ') || 'හිමිකරු'} | ${lotNo} (${parcelNo}) | ${landName} | ${extent}`,
        '',
        `ඉහත සඳහන් ඉඩම / පරවශතාවයට හිමිකම්, අයිතිවාසිකම් හෝ වෙනත් සම්බන්ධකම් කියා සිටින සියලු දෙනාම තම තමන් හෝ ඔවුනොවුන්ගෙන් ලියවිලිවලින් බලයලත් අයවලුන් හෝ ........................... දින පෙ.ව / ප.ව .................. ට ${officeName} දී මා හා සම්මුඛ විය යුතුය.`,
        '',
        `තවද ................................. වන දිනට මත්තෙන් ඒ ඉඩම / ඉඩම් සම්බන්ධයෙන් ඔවුන්ගේ අයිතිවාසිකම්වල ස්වභාවයත් එකී ඉඩම් / පරවශතාව ලබා ගැනීම ගැන වන්දි ඉල්ලීමට ඇති කරුණු පිළිබඳව ද විස්තර මා වෙත පිටපත් දෙකක් සහිත ලියවිල්ලක් දැනුම් දිය යුතුයි.`,
        '',
        `එමෙන්ම ඔබගේ අයිතිවාසිකම් ඔප්පු කිරීම සඳහා අවශ්‍ය වන පහත සඳහන් ලියවිලි ද පරීක්ෂණයේ දී ඉදිරිපත් කළ යුතුය:`,
        `01. ඔබගේ ජාතික හැඳුනුම්පත හෝ ඔබගේ අනන්‍යතාවය තහවුරු කළ හැකි ග්‍රාම නිලධාරින්ගෙන් ලබා ගත් ලිපියක් (එම ලිපියේ ඔබගේ අත්සන සහතික කර තිබිය යුතුය).`,
        `02. ඔබ ඉදිරිපත් වන්නේ නියෝජිතයෙකු වෙනුවට නම් ඔහු හෝ ඇය විසින් ඔබ වෙත බලය පවරන ලද දිවුරුම් ප්‍රකාශයක්.`,
        `03. ඉඩමෙහි මුල් ඔප්පුව හා එහි ඡායා පිටපතක් හෝ ඉඩම් බෙදුම් නඩුවකින් වෙන් වූ ඉඩමක් නම් එහි නඩු තීන්දුව හා ඡායා පිටපතක්.`,
        `04. ඉඩම් පිඹුර / ප්ලෑන හා එහි ඡායා පිටපතක්.`,
        `05. ඉහත ඉඩමේ ඔප්පුවට අදාලව අවුරුදු 30ක් ඇතුළත් වන සේ මාස 03ට නොඅඩු කාලයක් ඇතුළත දී ලබා ගන්නා ලද පත්තිරු.`,
        `06. ඉඩමේ අයිතිය සඳහා අවුරුදු 10ට වඩා සේවා කාලයක් සහිත නීතිඥ මහතෙකුගෙන් ලබා ගත් හිමිකම් වාර්තාවක්.`,
        `07. ඔබ විසින් ඉල්ලා සිටින ලද වන්දි මුදල හා ඒ මුදල ගණන් බැලූ ආකාරය සඳහන් ලිපියක්.`,
        `08. ඉඩමේ ඔප්පුවෙහි නමෙහි, ගැසට් නිවේදනයේ නමෙහි වෙනසක් ඇත්නම් ඒ දෙකෙන්ම හැඳින්වෙන්නේ එකම ඉඩමක් වන බවට දිවුරුම් ප්‍රකාශයක්.`,
        `09. ඉඩමේ හිමිකරු මියගිය අයෙකු නම් ඔහුගේ මරණ සහතිකයේ මුල් පිටපත හා එහි ඡායා පිටපතක් / එසේ මිය ගිය අය ඔබගේ ස්වාමිපුරුෂයා හෝ භාර්යාව වන අවස්ථාවකදී නම් ඔබගේ විවාහ සහතිකයේ මුල් පිටපත හා එහි ඡායා පිටපතක්.`,
        `10. මියගිය තැනැත්තාගේ දරුවන් වේ නම්, ඔවුන්ගේ උප්පැන්න සහතිකවල මුල් පිටපත් හා එහි ඡායා පිටපතක් බැගින් / මිය ගිය අය ඔබගේ මව හෝ පියා වේ නම් එම අයගේ විවාහක භාර්යාව හෝ ස්වාමිපුරුෂයා ද මිය ගොස් ඇති අවස්ථාවක දී එම අයගේ මරණ සහතිකය ද ඉදිරිපත් කළ යුතුය.`,
        '',
        `පරීක්ෂණ දිනයේදීම ඉහත සඳහන් ලියවිලි මා වෙත ඉදිරිපත් කරන්නේ නම් වන්දි මුදල ගෙවීමට හිමිකම තීරණය කිරීමේදී එම ලියවිලි ගෙන්වා ගැනීම සඳහා නිතර නිතර ඔබ කාර්යාලයට කැඳවීමෙන් ඔබට ඇති වන අපහසුතාවය මඟ හැරී යන බවද කාරුණිකව මතක් කරමි.`,
        signatureFooter,
      ].join('\n');
      return { subject: `${getNoticeOptionLegalTitle(sectionDef, 'si')} — ${parcelNo}`, body, recipientName, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          '',
          `எனது இல.: ${acqRef}`,
          commonSchedule,
          `\nஉரிமையாளர்கள்:\n${ownersListText}`,
          `\nவிசாரணைத் திகதியில் (....................) ${officeName} இல் பின்வரும் 10 ஆவணங்களைச் சமர்ப்பிக்கவும்:`,
          `01. தேசிய அடையாள அட்டை / கிராம சேவையாளர் அத்தாட்சிப்படுத்திய கடிதம்.`,
          `02. பிரதிநிதித்துவம் எனின் அதிகாரப் பிரமாணப் பத்திரம்.`,
          `03. மூல உறுதிப்பத்திரம் & பிரதி (அல்லது பிரிவு வழக்கின் தீர்ப்பு).`,
          `04. காணி அளவைப் படம் / பிளான் & பிரதி.`,
          `05. கடந்த 30 ஆண்டுகளுக்கான பத்திரப் பதிவுச் சாற்றுக்கள் (பத்திரி / Extracts - 3 மாதங்களுக்குள் பெறப்பட்டது).`,
          `06. 10 ஆண்டுகளுக்கு மேற்பட்ட அனுபவம் கொண்ட சட்டத்தரணியின் உரிமை அறிக்கை (Title Report).`,
          `07. கோரப்படும் நட்டஈட்டுத் தொகை மற்றும் கணக்கீட்டு விவரக் கடிதம்.`,
          `08. உறுதியிலும் வர்த்தமானியிலும் காணிப் பெயரில் வேறுபாடு இருப்பின் ஒரே காணி என்பதற்கான சத்தியக்கடதாசி.`,
          `09. உரிமையாளர் காலமானவராயின் மூல மரணச் சான்றிதழ் & திருமணச் சான்றிதழ்.`,
          `10. வாரிசுதாரர்களின் பிறப்புச் சான்றிதழ்கள் மற்றும் பெற்றோரின் மரணச் சான்றிதழ்கள்.`,
          signatureFooter,
        ].join('\n'),
        recipientName,
        recipientAddress,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        '',
        `My No.: ${acqRef}`,
        commonSchedule,
        `\nClaimants:\n${ownersListText}`,
        `\nAll claimants are summoned to appear for the Section 9 Title Inquiry at ${officeName} on .................... with the following ten (10) documents:`,
        `01. National Identity Card or Grama Niladhari identity letter with certified signature.`,
        `02. Sworn Affidavit of authorization if appearing as an agent/representative.`,
        `03. Original Title Deed & photocopy (or Partition Decree & photocopy).`,
        `04. Survey Plan & photocopy.`,
        `05. 30-Year Land Registry Extracts (Paththiru) obtained within the last 3 months.`,
        `06. Title Report issued by an Attorney-at-Law with over 10 years' standing.`,
        `07. Written statement showing compensation claimed and basis of calculation.`,
        `08. Affidavit confirming identity if the land name differs between Deed and Gazette.`,
        `09. Original Death Certificate & photocopy (and Marriage Certificate if surviving spouse).`,
        `10. Original Birth Certificates of children / Death Certificates of deceased parents/spouse.`,
        signatureFooter,
      ].join('\n'),
      recipientName,
      recipientAddress,
    };
  }

  // =========================================================================
  // 7. SECTION 10(1)(a) & 10(1)(b) — Editable Auto Title Decision
  // =========================================================================
  if (sectionCode === 'SEC_10_1A' || sectionCode === 'SUB_10_1A' || sectionCode === 'SUB_10_1B') {
    const isCourtDispute = sectionCode === 'SUB_10_1B' || Boolean(parcel?.has_court_case);
    const compDetails =
      parcelComps.length > 0
        ? parcelComps
            .map((c, idx) => {
              const ownerObj = owners.find((o) => o.id === c.person_id || o.personal_id === c.personal_id);
              const ownerLabel = tr(ownerObj?.person_name, c.personal_id || `#${idx + 1}`);
              return lang === 'ta'
                ? `  • ${ownerLabel}: காணி ${c.land_value.toLocaleString()} | கட்டிடம் ${c.building_value.toLocaleString()} | பயிர் ${c.crop_value.toLocaleString()} | மொத்த நட்டஈடு: LKR ${c.compensation_amount.toLocaleString()} (${c.current_status})`
                : lang === 'en'
                  ? `  • ${ownerLabel}: Land ${c.land_value.toLocaleString()} | Buildings ${c.building_value.toLocaleString()} | Crops ${c.crop_value.toLocaleString()} | Total Comp: LKR ${c.compensation_amount.toLocaleString()} (${c.current_status})`
                  : `  • ${ownerLabel}: ඉඩම් රු. ${c.land_value.toLocaleString()} | ගොඩනැගිලි රු. ${c.building_value.toLocaleString()} | බෝග රු. ${c.crop_value.toLocaleString()} | ව්‍යවස්ථාපිත/2008 රු. ${(
                      (c.statutory_compensation || 0) + (c.regulation_2008_allowance || 0)
                    ).toLocaleString()} | මුළු වන්දිය: රු. ${c.compensation_amount.toLocaleString()} [${c.current_status}]`;
            })
            .join('\n')
        : '';

    const interestDetails =
      parcelInterests.length > 0
        ? parcelInterests
            .map(
              (intr) =>
                `  • ${intr.interest_period_from || '—'} → ${intr.interest_period_to || '—'} (${intr.interest_rate}%): LKR ${(
                  intr.interest_amount || 0
                ).toLocaleString()} [${intr.current_status}]`
            )
            .join('\n')
        : '';

    const courtBlock =
      parcel?.has_court_case || isCourtDispute
        ? lang === 'ta'
          ? `\nநீதிமன்ற / தகராறு விவரங்கள்:\n  • வழக்கு இல.: ${parcel?.court_case_no || '[வழக்கு இல. உள்ளிடவும்]'}\n  • நிலை: ${tr(parcel?.court_case_status, 'பிரிவு 10(1)(ஆ) கீழ் மாவட்ட நீதிமன்ற ஆற்றுகை')}`
          : lang === 'en'
            ? `\nDispute / District Court Reference Details:\n  • Case No.: ${parcel?.court_case_no || '[Enter Case No]'}\n  • Filing Method: ${parcel?.court_case_filing_method || 'Section 10(1)(b)'}\n  • Status: ${tr(parcel?.court_case_status, 'Referred / Pending Court Determination')}`
            : `\nඅධිකරණ / හිමිකම් ආරවුල් තොරතුරු:\n  • නඩු අංකය: ${parcel?.court_case_no || '[නඩු අංකය ඇතුළත් කරන්න]'}\n  • ගොනු කළ ක්‍රමවේදය: ${
                parcel?.court_case_filing_method === 'sec_33'
                  ? '33 වගන්තිය යටතේ'
                  : parcel?.court_case_filing_method === 'sec_10_1_b_ag'
                    ? '10(1)(b) වගන්තිය යටතේ නීතිපති මගින්'
                    : parcel?.court_case_filing_other || '10(1)(ආ) වගන්තිය යටතේ'
              }\n  • නඩුවේ තත්ත්වය: ${parcel?.court_case_status || 'දිසා අධිකරණය වෙත යොමු කර ඇත / විභාග වෙමින් පවතී'}`
        : '';

    const decisionHeader =
      lang === 'ta'
        ? isCourtDispute
          ? `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 9 இன் கீழ் ${letterDate} அன்று நடத்தப்பட்ட உரிமை விசாரணையின் பின்னர், கீழே அட்டவணையில் குறிப்பிடப்பட்டுள்ள காணித் துண்டின் உரிமை தொடர்பில் சர்ச்சை நிலவுவதால் பிரிவு 10(1)(ஆ) இன் பிரகாரம் மாவட்ட நீதிமன்றத்திற்கு ஆற்றுப்படுத்தத் தீர்மானிக்கப்பட்டுள்ளது.`
          : `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 9 இன் கீழ் ${officeName} இனால் நடத்தப்பட்ட உரிமை விசாரணையில் சமர்ப்பிக்கப்பட்ட உறுதிகள், வரைபடங்கள் மற்றும் சாட்சியங்களைப் பரிசீலித்த பின்னர், சட்டத்தின் பிரிவு 10(1)(அ) இன் பிரகாரம் கீழ் அட்டவணையில் விவரிக்கப்பட்டுள்ள காணிக்கான எனது உரிமைத் தீர்மானத்தை இத்தால் அறிவிக்கின்றேன்.`
        : lang === 'en'
          ? isCourtDispute
            ? `Whereas a Title Inquiry under Section 9 of the Land Acquisition Act No. 9 of 1950 was held in respect of the land parcel described below, and conflicting/unresolved claims arose, notice is hereby given that the matter is referred to the District Court under Section 10(1)(b) of the said Act.`
            : `Having examined all deeds, survey plans, pedigree evidence, and statements submitted at the Title Inquiry conducted by ${officeName} under Section 9 of the Land Acquisition Act No. 9 of 1950, I hereby make and publish my formal Title Determination under Section 10(1)(a) of the said Act.`
          : isCourtDispute
            ? `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 9 වන වගන්තිය යටතේ පැවති හිමිකම් විමර්ශනයේදී හිමිකම් පිළිබඳ නෛතික ආරවුලක් පවතින බැවින්, පනතේ 10(1)(ආ) වගන්තිය ප්‍රකාරව මෙම හිමිකම් තීරණය නීතිපති / දිසා අධිකරණය වෙත යොමු කිරීමට තීරණය කරන ලද බව මෙයින් දන්වමි.`
            : `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 9 වන වගන්තිය යටතේ ${officeName} විසින් පවත්වන ලද හිමිකම් විමර්ශනයේදී ඉදිරිපත් කරන ලද මුල් ඔප්පු, පත්තිරු, පිඹුරුපත්, උරුම ලේඛන හා වාචික ප්‍රකාශ විධිමත්ව පරීක්ෂා කිරීමෙන් අනතුරුව, පනතේ 10(1)(අ) වගන්තිය ප්‍රකාරව පහත උපලේඛනයේ සඳහන් ඉඩම් කොටස සම්බන්ධ හිමිකම් තීරණය පහත පරිදි ප්‍රකාශයට පත් කරමි.`;

    const decisionFindingBox =
      lang === 'ta'
        ? `உரிமைத் தீர்மானம் (திருத்தக்கூடியது / Editable):\n  • உறுதிப்படுத்தப்பட்ட உரிமையாளர்கள் & பங்குகள்:\n${ownersListText}\n  • பிரிவு 9 விசாரணைக் குறிப்பு: [உறுதி இல., திகதி, ஆவண விவரங்களை இங்கு திருத்தவும்]${
            parcel?.status_pause_reason ? `\n  • தற்போதைய நிலைக் குறிப்பு: ${tr(parcel.status_pause_reason)}` : ''
          }${courtBlock}`
        : lang === 'en'
          ? `TITLE DETERMINATION & FINDINGS (Editable):\n  • Determined Claimants, NICs & Apportioned Shares:\n${ownersListText}\n  • Section 9 Inquiry Findings / Deed Reference: [Edit Deed Numbers, Registration Folio & Inquiry Remarks here]${
              parcel?.status_pause_reason ? `\n  • Status Note: ${tr(parcel.status_pause_reason)}` : ''
            }${courtBlock}`
          : `10(1) හිමිකම් තීරණය හා නිගමන (අවශ්‍ය පරිදි සංස්කරණය කළ හැක):\n  • තහවුරු කරන ලද හිමිකම්කරුවන් හා හිමිකම් කොටස්:\n${ownersListText}\n  • 9 වගන්ති විමර්ශන සටහන් / ඔප්පු විස්තර: [මුල් ඔප්පු අංක, ලියාපදිංචි දිනය, බැඳීම් හෝ විශේෂ කොන්දේසි මෙහි සංස්කරණය කරන්න]${
              parcel?.status_pause_reason ? `\n  • වත්මන් තත්ත්ව සටහන: ${parcel.status_pause_reason}` : ''
            }${courtBlock}`;

    const closingNote =
      lang === 'ta'
        ? `இவ்வுரிமைத் தீர்மானம் தொடர்பில் ஆட்சேபனை இருப்பின், பிரிவு 10(1)(அ) இன் கீழ் இவ்வறிவிப்பு கிடைத்த 14 நாட்களுக்குள் மாவட்ட நீதிமன்றத்திற்கு ஆற்றுப்படுத்துமாறு எழுத்துமூலம் கோரலாம்.`
        : lang === 'en'
          ? `Any claimant dissatisfied with this Title Determination has the right under Section 10(1)(a) of the Act to apply in writing within fourteen (14) days of receipt requesting reference to the District Court.`
          : `මෙම 10(1) හිමිකම් තීරණය පිළිබඳ යම් අතෘප්තියක් වේ නම්, පනතේ 10(1)(අ) වගන්තිය යටතේ මෙම නිවේදනය ලැබී දින 14 ක් ඇතුළත දිසා අධිකරණය වෙත යොමු කරන ලෙස ලිඛිතව ඉල්ලා සිටීමට ඔබට අයිතිය ඇත.`;

    const sections = [
      getNoticeOptionLegalTitle(sectionDef, lang),
      `Ref / යොමු අංකය: ${acqRef}`,
      '',
      decisionHeader,
      '',
      lang === 'ta' ? '1. காணி மற்றும் திட்ட விவர அட்டவணை:' : lang === 'en' ? '1. SCHEDULE OF ACQUIRED LAND PARCEL & PROJECT:' : '1. ව්‍යාපෘතිය හා ඉඩම් කොටස පිළිබඳ උපලේඛනය:',
      commonSchedule,
      projectGazettesList ? `\n${lang === 'ta' ? 'பதிவேற்றப்பட்ட வர்த்தமானிகள்:' : lang === 'en' ? 'Linked Project Gazettes:' : 'ව්‍යාපෘතියට අදාළ ගැසට් පත්‍ර:'}\n${projectGazettesList}` : '',
      '',
      `2. ${decisionFindingBox}`,
      compDetails ? `\n${lang === 'ta' ? '3. மதிப்பீடு / நட்டஈட்டு விவரம்:' : lang === 'en' ? '3. VALUATION & COMPENSATION SUMMARY:' : '3. තක්සේරු හා වන්දි දත්ත සාරාංශය:'}\n${compDetails}` : '',
      interestDetails ? `\n${lang === 'ta' ? '4. சட்ட வட்டி விவரம்:' : lang === 'en' ? '4. STATUTORY INTEREST DETAILS:' : '4. ව්‍යවස්ථාපිත පොලී තොරතුරු:'}\n${interestDetails}` : '',
      '',
      closingNote,
      signatureFooter,
    ].filter((part) => part !== '');

    return { subject: `${getNoticeOptionLegalTitle(sectionDef, lang)} — ${parcelNo}`, body: sections.join('\n'), recipientName, recipientAddress };
  }

  // =========================================================================
  // 8. SECTION 17 & SUB 17(1) — Authentic 17th Award Determination Form
  // =========================================================================
  if (sectionCode === 'SEC_17' || sectionCode === 'SUB_17_1') {
    const awardRows =
      targetOwners.length > 0
        ? targetOwners
            .map((o) => {
              const ownerComp = parcelComps.find((c) => c.person_id === o.id || c.personal_id === o.personal_id);
              const amt = ownerComp ? ownerComp.compensation_amount : totalComp;
              return `  • ${tr(o.person_name)} (${tr(o.address, '—')})  |  ${formatOptionByLang(
                o.ownership_type,
                OWNERSHIP_TYPE_OPTIONS,
                lang
              )}  |  LKR ${amt.toLocaleString()}`;
            })
            .join('\n')
        : `  • ${lang === 'ta' ? 'உரிமையாளர்' : lang === 'en' ? 'Claimant' : 'හිමිකරු'}  |  LKR ${totalComp.toLocaleString()}`;

    if (lang === 'si') {
      const body = [
        `1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනත (460 වන පරිච්ඡේදය)`,
        `17 වන තීරණය`,
        '',
        `මූ.පි. (${planNo}) මූලික පිඹුරේ කැබලි අංක ${lotNo} (${parcelNo})`,
        `මගේ අංකය - ${acqRef}`,
        '',
        `ශ්‍රී ලංකාද්වීපයේ, ${province} පළාතේ, ${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ, ප්‍රාදේශීය ලේකම් ධූරය දරන මම පහත සඳහන් තීරණය කරමි.`,
        '',
        `I (වන්දි මුදල් අයත් තැනැත්තාගේ නම සහ ලිපිනයන්)  |  II (සම්බන්ධතාවය)  |  ලැබිය යුතු මුළු වන්දි මුදල`,
        awardRows,
        '',
        `01. ඉඩම/පරවශතාව අත්කර ගැනීමට ඉල්ලන මුළු වන්දි මුදල පර්චස් 01 ට රු. .......................... කි.`,
        `02. ඉහත සඳහන් ඉඩම / පරවශතාව අත්කර ගැනීම සඳහා ඉහත සඳහන් තැනැත්තාට රු. ${totalComp.toLocaleString()} ක මුදලක් වශයෙන් මේ දිවයිනේ ආණ්ඩුව විසින් ගෙවනවා ඇත.`,
        `03. ඉඩමේ සාරාංශය: ${landName} | ප්‍රමාණය: ${extent} | ගම: ${village} | GN වසම: ${gnDiv}`,
        `04. ඉහත සඳහන් 03 වන ඡේදය යටතේ නම් සඳහන් තැනැත්තෙකු 7 වන වගන්තිය හෝ 15 වන වගන්තිය හෝ 16(1)/(2) වගන්ති යටතේ තමාට වන්දි හිමි යැයි දන්වා ඇත්නම්, නියම කර ඇති වන්දි මුදල ප්‍රමාණවත් නැතැයි යන කරුණු උඩ මෙම තීරණයට විරුද්ධව සමාලෝචන මණ්ඩලයට ඇපෑල් ගත හැකිය. මේ තීරණය පිළිබඳ දැන්වීම් ලැබීමෙන් පසු දින 21 ක් තුළදී ඇපෑල් නොගත්තොත් ඊට පසු ඉදිරිපත් කරන ඇපෑල් මණ්ඩලය භාරගනු නොලැබේ.`,
        '',
        `05. ඉඩම් අත්කර ගැනීමේ සමාලෝචන මණ්ඩලයේ ලිපිනය පහත සඳහන් වේ.`,
        `    සභාපති, ඉඩම් අත්කර ගැනීමේ සමාලෝචන මණ්ඩලය,`,
        `    මිහිකත මැඳුර, ඉඩම් මහ ලේකම් කාර්යාලය, අංක 122/6, රජමල්වත්ත පාර, බත්තරමුල්ල.`,
        signatureFooter,
      ].join('\n');
      return { subject: `${getNoticeOptionLegalTitle(sectionDef, 'si')} — ${parcelNo}`, body, recipientName, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          '',
          `வரைபட இல. ${planNo} | துண்டு இல. ${lotNo} (${parcelNo}) | எனது இல.: ${acqRef}`,
          `${province}, ${district} மாவட்டம், ${dsDivision} பிரதேச செயலகப் பிரிவின் பிரதேச செயலாளர் ஆகிய நான் பின்வருமாறு தீர்மானிக்கிறேன்:`,
          '',
          `I & II. நட்டஈட்டுக்கு உரித்துடையவர்கள் & தொகை:\n${awardRows}`,
          '',
          `01. கோரப்பட்ட நட்டஈடு (பேர்ச் 01 இற்கு): LKR ..........................`,
          `02. அரசாங்கத்தினால் செலுத்தப்படும் மொத்த நட்டஈட்டுத் தொகை: LKR ${totalComp.toLocaleString()}`,
          `03. காணி விவரம்: ${landName} | பரப்பளவு: ${extent} | கிராமம்: ${village} (${gnDiv})`,
          `04. இத்தீர்மானத்தில் திருப்தியற்றிருப்பின் அறிவிப்பு கிடைத்த 21 நாட்களுக்குள் தலைவர், காணி சுவீகரிப்பு மீளாய்வுச் சபை, மிகிகத மெதுர, இல. 122/6, ரஜமல்வத்தை வீதி, பத்தரமுல்லை எனும் முகவரிக்கு மேன்முறையீடு செய்யலாம்.`,
          signatureFooter,
        ].join('\n'),
        recipientName,
        recipientAddress,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        '',
        `Plan No.: ${planNo} | Lot No.: ${lotNo} (${parcelNo}) | My No.: ${acqRef}`,
        `I, the Divisional Secretary of ${dsDivision}, ${district} District, ${province}, do hereby determine as follows:`,
        '',
        `Columns I & II — Claimants, Interests & Compensation Awarded:\n${awardRows}`,
        '',
        `01. Total compensation claimed per perch: LKR ..........................`,
        `02. Total compensation payable by the Government: LKR ${totalComp.toLocaleString()}`,
        `03. Land Summary: ${landName} | Extent: ${extent} | Village: ${village} (${gnDiv})`,
        `04. Any claimant aggrieved with the sufficiency of this Award may appeal within twenty-one (21) days of receipt of notice to: Chairman, Land Acquisition Board of Review, Mihikatha Medura, No. 122/6, Rajamalwatta Road, Battaramulla.`,
        signatureFooter,
      ].join('\n'),
      recipientName,
      recipientAddress,
    };
  }

  // =========================================================================
  // 9. SECTION 33: FORM D-25 & D-22
  // =========================================================================
  if (sectionCode === 'SUB_33_D25') {
    if (lang === 'si') {
      const body = [
        `ඩී - 25`,
        `${district} දිසා අධිකරණයේ දී`,
        '',
        `ප්‍රාදේශීය ලේකම් / ඉඩම් අත්කර ගැනීමේ නිලධාරි, ${officeName}   (පැමිණිලිකරු)`,
        `  - එදිරිව -`,
        `රෙජිස්ට්‍රාර්, දිසා අධිකරණය - ${district}   (වගඋත්තරකරු)`,
        '',
        `1955.07.01 දින අංක 10812 දරන ලංකාණ්ඩුවේ ගැසට් පත්‍රයේ පළවූ 1955 ඉඩම් අත්කර ගැනීමේ (වන්දි මුදල් උසාවියේ තැන්පත් කිරීම පිළිබඳ) රෙගුලාසි සමඟ කියවෙන, ඉඩම් අත්පත් කර ගැනීමේ පනතේ (460 වන පරිච්ඡේදය) වන්දියකට හිමිකම්ලත් තැනැත්තා එය භාරගැනීම ප්‍රතික්ෂේප කරන අවස්ථාවක / සෙවීමෙන් පසු සොයාගත නොහැකි අවස්ථාවක / මියගිය අවස්ථාවක / හිමිකම්ලත් තැනැත්තා කවරෙකුදැයි නොදන්නා අවස්ථාවක වන්දි මුදල් ගෙවීම ගැන සඳහන් 33 වන වගන්තිය යටතේ පහත විස්තර වන ඉඩමට හිමිකම් පෑමක් නොමැති / ආරවුල් හෙයින්, රුපියල් ${totalComp.toLocaleString()} ක මුදල අධිකරණයේ තැන්පත් කිරීමට අදහස් කරමි.`,
        '',
        `02. එබැවින්, එම මුදල තැන්පත් කිරීමට හැකිවන සේ තැන්පත් මුදල් සටහනක් ඉල්ලා සිටිමි.`,
        `03. මෙම මුදල් භාරකරු වශයෙන් ${district} දිසා අධිකරණයේ රෙජිස්ට්‍රාර් පත් කරන මෙන් ඉල්ලමි.`,
        `04. මේ සමඟ 10(1)(අ) දැන්වීම, 17 වන තීරණය, 5 හා 7 ගැසට් පත්‍ර (සිංහල, දෙමළ, ඉංග්‍රීසි), පුවත්පත් දැන්වීම්, මූලික පිඹුර හා කට්ටි විස්තරය ඉදිරිපත් කරමි.`,
        '',
        `ඉඩමේ විස්තරය:`,
        `${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ ${village} (${gnDiv}) ගමේ පිහිටි, අංක ${planNo} මූලික පිඹුරේ කැබලි අංක ${lotNo} (${parcelNo}), ප්‍රමාණය ${extent} ක් වූ ${landName} නැමැති ඉඩම.`,
        `නඩු අංකය: ${parcel?.court_case_no || '........................'}`,
        signatureFooter,
      ].join('\n');
      return { subject: `ඩී - 25 | 33 වගන්තිය දිසා අධිකරණ වන්දි තැන්පතු අයදුම — ${parcelNo}`, body, recipientName: 'රෙජිස්ට්‍රාර්', recipientAddress: `දිසා අධිකරණය, ${district}.` };
    }
    if (lang === 'ta') {
      return {
        subject: `படிவம் டி-25 | பிரிவு 33 மாவட்ட நீதிமன்ற நட்டஈடு வைப்பு விண்ணப்பம் — ${parcelNo}`,
        body: [
          `டி-25 | ${district} மாவட்ட நீதிமன்றத்தில்`,
          `வாதி: பிரதேச செயலாளர் / காணி சுவீகரிப்பு அலுவலர் (${officeName}) | பிரதிவாதி: பதிவாளர், மாவட்ட நீதிமன்றம் (${district})`,
          `1955.07.01 வர்த்தமானி இல. 10812 விதிகளுடன் இணைந்து வாசிக்கப்படும் காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 33 இன் கீழ், LKR ${totalComp.toLocaleString()} நட்டஈட்டுத் தொகையை மாவட்ட நீதிமன்றத்தில் வைப்பு செய்ய அனுமதி கோருகின்றேன்.`,
          `\nகாணி விவரம்:\n${commonSchedule}`,
          signatureFooter,
        ].join('\n'),
        recipientName: 'பதிவாளர்',
        recipientAddress: `மாவட்ட நீதிமன்றம், ${district}.`,
      };
    }
    return {
      subject: `Form D-25 | Application for Deposit of Compensation in District Court (Sec 33) — ${parcelNo}`,
      body: [
        `FORM D-25 | IN THE DISTRICT COURT OF ${district.toUpperCase()}`,
        `Plaintiff: Divisional Secretary / Acquiring Officer (${officeName}) vs. Defendant: Registrar, District Court of ${district}`,
        `Pursuant to Section 33 of the Land Acquisition Act (Chapter 460) read with the 1955 Regulations (Gazette No. 10812 of 1955.07.01), I propose to deposit LKR ${totalComp.toLocaleString()} in Court as compensation due for the land described below and pray for a Deposit Note appointing the Registrar as custodian.`,
        `\nSchedule of Land:\n${commonSchedule}`,
        signatureFooter,
      ].join('\n'),
      recipientName: 'The Registrar',
      recipientAddress: `District Court, ${district}.`,
    };
  }

  if (sectionCode === 'SUB_33_1') {
    if (lang === 'si') {
      const body = [
        `ඩී - 22`,
        `1964 අංක 28 දරන ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනත (460 වැනි පරිච්ඡේදය)`,
        `33 වන වගන්තිය යටතේ දැන්වීමයි.`,
        '',
        `මගේ අංකය : ${acqRef}`,
        '',
        `${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් වන මා විසින් ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය) 33 වැනි වගන්තිය යටතේ පහත සඳහන් උපලේඛණයේ විස්තර කරන ඉඩම් අත්කර ගැනීම සඳහා නියමිත වන්දි මුදල වන රු. ${totalComp.toLocaleString()} ක මුදලක් අයිතිකරුවන්ට ලබා ගැනීම පිණිස ${district} දිස්ත්‍රික් අධිකරණයේ නඩු අංක ${parcel?.court_case_no || '............................'} යටතේ බැර කර ඇති බව මෙයින් දන්වමි.`,
        '',
        `ඉඩමේ නම   :- ${landName}`,
        `පිඹුරු අංකය :- ${planNo}`,
        `කැබලි අංක  :- ${lotNo} (${parcelNo})`,
        `ප්‍රමාණය     :- ${extent}`,
        `පිහිටීම     :- ${village}, ${gnDiv}, ${dsDivision}`,
        signatureFooter,
      ].join('\n');
      return { subject: `ඩී - 22 | 33 වන වගන්තිය යටතේ අධිකරණ තැන්පත් දැන්වීම — ${parcelNo}`, body, recipientName, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `படிவம் டி-22 | பிரிவு 33 நீதிமன்ற வைப்பு அறிவித்தல் — ${parcelNo}`,
        body: [
          `டி-22 | காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 33 இன் கீழான அறிவித்தல்`,
          `எனது இல.: ${acqRef}`,
          `${district} மாவட்டம், ${dsDivision} பிரதேச செயலாளர் ஆகிய நான், சட்டத்தின் பிரிவு 33 இன் கீழ் LKR ${totalComp.toLocaleString()} நட்டஈட்டுத் தொகையை ${district} மாவட்ட நீதிமன்ற வழக்கு இல. ${parcel?.court_case_no || '............................'} இல் வைப்பு செய்துள்ளேன் என இத்தால் அறியத்தருகின்றேன்.`,
          `\nகாணிப் பெயர்: ${landName} | வரைபடம்: ${planNo} | துண்டு: ${lotNo} (${parcelNo}) | பரப்பளவு: ${extent}`,
          signatureFooter,
        ].join('\n'),
        recipientName,
        recipientAddress,
      };
    }
    return {
      subject: `Form D-22 | Notice of Compensation Deposited in Court (Section 33) — ${parcelNo}`,
      body: [
        `FORM D-22 | NOTICE UNDER SECTION 33 OF THE LAND ACQUISITION ACT`,
        `My No.: ${acqRef}`,
        `I, Divisional Secretary of ${dsDivision}, ${district} District, hereby give notice pursuant to Section 33 of the Land Acquisition Act (Chapter 460) that the sum of LKR ${totalComp.toLocaleString()} being compensation for the land described below has been deposited in the District Court of ${district} under Case No. ${parcel?.court_case_no || '............................'}.`,
        `\nLand Name: ${landName} | Plan No.: ${planNo} | Lot No.: ${lotNo} (${parcelNo}) | Extent: ${extent}`,
        signatureFooter,
      ].join('\n'),
      recipientName,
      recipientAddress,
    };
  }

  // =========================================================================
  // 10. SUB_38A_REQ — Request to Ministry for 38(a) Proviso Order (01-09)
  // =========================================================================
  if (sectionCode === 'SUB_38A_REQ') {
    const gaz5 = findGazetteMeta(project, 'sec_5');
    const gaz7 = findGazetteMeta(project, 'sec_7');
    if (lang === 'si') {
      const body = [
        `මගේ අංකය : ${acqRef} | ඔබේ අංකය : ${ministryRef}`,
        `${officeName}, ${letterDate}`,
        '',
        `ලේකම්,`,
        `කෘෂිකර්ම, පශු සම්පත්, ඉඩම් සහ වාරිමාර්ග අමාත්‍යාංශය,`,
        `ඉඩම් මහ ලේකම් කාර්යාලය,`,
        `1200/6, රජමල්වත්ත පටුමග, බත්තරමුල්ල.`,
        '',
        `"${projTitle}" (${projCode}) සඳහා ඉඩම් අත්කර ගැනීම — 38(අ) ආඥාව ඉල්ලීම`,
        '',
        `01. ඉහත සඳහන් අත්පත් කිරීමට අදාලව 2 වන වගන්තියේ නියමය යටතේ පිළියෙළ කළ දැන්වීම් විධිමත් පරිදි අදාල ස්ථානවල ප්‍රසිද්ධ කරන ලදී.`,
        `02. 4 වන වගන්තියේ නියමය යටතේ පිළියෙළ කළ දැන්වීම් විධිමත් පරිදි අදාල ස්ථානවල ප්‍රසිද්ධ කරන ලදී.`,
        `03. 5 වන වගන්තියේ ප්‍රකාශය ${gaz5?.gazette_no || '............................'} අංක හා ${gaz5?.gazette_date || '.....................'} දිනැති අතිවිශේෂ ගැසට් පත්‍රයේ පළ කරවා ප්‍රසිද්ධ කරන ලදී.`,
        `04. මගේ මැනුම් නියෝගයට අනුව ${district} මැනුම් අධිකාරී විසින් පිළියෙළ කරන ලද අංක ${planNo} මූලික පිඹුර ලබා ගතිමි.`,
        `05. අනතුරුව අංක ${gaz7?.gazette_no || '.............................'} හා ${gaz7?.gazette_date || '.......................'} දිනැති ගැසට් පත්‍රය මගින් 7 වන වගන්තියේ දැන්වීම් ප්‍රසිද්ධ කරවා, 9 වන වගන්තිය යටතේ හිමිකම් පරීක්ෂණ නිසි පරිදි පවත්වා 10 වන වගන්තිය යටතේ තීරණය නිකුත් කරන ලදී.`,
        `06. අත්පත් කිරීමට යටත් ඉඩම් සඳහා ${parcel?.has_court_case ? `නඩු අංක ${parcel.court_case_no} පවතී` : 'නඩු පැවරීමක් නැත'}.`,
        `07. අත්පත් කිරීමට අදාල ඉඩමේ වන්දි, තක්සේරු දෙපාර්තමේන්තුව ලවා තක්සේරු කරවා 17 වන වගන්තිය යටතේ ප්‍රදානය (රු. ${totalComp.toLocaleString()}) නිකුත් කරන ලදී.`,
        `08. ප්‍රදානය කරන ලද වන්දි මුදලට විරුද්ධව සමාලෝචන මණ්ඩලය වෙත අභියාචනා කර ඇති බවක් වාර්තා නොවේ.`,
        `09. අත්පත් කිරීමට යටත් ඉඩමට අදාල වන්දි මුදල් සම්පූර්ණයෙන් ගෙවා අවසන් කර ඇත.`,
        '',
        `එබැවින් නිරවුල් භුක්තිය රජය වෙනුවෙන් භාර ගැනීම සඳහා පනතේ 38(අ) වගන්තිය යටතේ ආඥාව නිකුත් කරන මෙන් ඉල්ලා සිටිමි.`,
        signatureFooter,
      ].join('\n');
      return { subject: `38(අ) ආඥාව නිකුත් කරන මෙන් ඉල්ලීම — ${projTitle} (${parcelNo})`, body, recipientName: 'ලේකම්, ඉඩම් අමාත්‍යාංශය', recipientAddress: '1200/6, රජමල්වත්ත පටුමග, බත්තරමුල්ල.' };
    }
    if (lang === 'ta') {
      return {
        subject: `பிரிவு 38(அ) கட்டளை வெளியிடுமாறு கோரிக்கை — ${projTitle} (${parcelNo})`,
        body: [
          `எனது இல.: ${acqRef} | உமது இல.: ${ministryRef}`,
          `செயலாளர், காணி அமைச்சு, 1200/6, ரஜமல்வத்தை ஒழுங்கை, பத்தரமுல்லை.`,
          `"${projTitle}" (${parcelNo}) தொடர்பில் பிரிவு 38(அ) கட்டளைக் கோரிக்கை:`,
          `01. பிரிவு 2 அறிவிப்புகள் முறைப்படி வெளியிடப்பட்டன.`,
          `02. பிரிவு 4 அறிவிப்புகள் காட்சிப்படுத்தப்பட்டன.`,
          `03. பிரிவு 5 பிரகடன வர்த்தமானி (${gaz5?.gazette_no || '—'}) பிரசுரிக்கப்பட்டது.`,
          `04. ஆரம்ப வரைபடம் (${planNo}) பெறப்பட்டது.`,
          `05. பிரிவு 7 வர்த்தமானி (${gaz7?.gazette_no || '—'}), பிரிவு 9 விசாரணை & பிரிவு 10 தீர்மானம் வெளியிடப்பட்டன.`,
          `06. காணி தொடர்பில் வழக்குகள் இல்லை.`,
          `07. மதிப்பீடு பெறப்பட்டு பிரிவு 17 தீர்மானம் (LKR ${totalComp.toLocaleString()}) வழங்கப்பட்டது.`,
          `08. மீளாய்வுச் சபை மேன்முறையீடு இல்லை.`,
          `09. நட்டஈடு முழுமையாகச் செலுத்தப்பட்டுள்ளது.`,
          `\nஎனவே பிரிவு 38(அ) கட்டளையை வெளியிடுமாறு கேட்டுக்கொள்கிறேன்.`,
          signatureFooter,
        ].join('\n'),
        recipientName: 'செயலாளர், காணி அமைச்சு',
        recipientAddress: '1200/6, ரஜமல்வத்தை ஒழுங்கை, பத்தரமுல்லை.',
      };
    }
    return {
      subject: `Request for Issue of Section 38(a) Proviso Order — ${projTitle} (${parcelNo})`,
      body: [
        `My Ref: ${acqRef} | Your Ref: ${ministryRef}`,
        `Secretary, Ministry of Agriculture, Livestock, Lands and Irrigation, Land Secretariat, 1200/6, Rajamalwatta Lane, Battaramulla.`,
        `Request for Section 38(a) Proviso Order — "${projTitle}" (${parcelNo}):`,
        `01. Section 2 notices were duly prepared and displayed.`,
        `02. Section 4 notices were duly published.`,
        `03. Section 5 Declaration was published in Extraordinary Gazette (${gaz5?.gazette_no || '—'}).`,
        `04. Preliminary Plan No. ${planNo} was obtained from the Superintendent of Surveys.`,
        `05. Section 7 Gazette (${gaz7?.gazette_no || '—'}), Section 9 Title Inquiry, and Section 10 Decision were duly completed.`,
        `06. No litigation is pending against the acquisition.`,
        `07. Valuation obtained and Section 17 Award (LKR ${totalComp.toLocaleString()}) issued.`,
        `08. No appeal reported to the Board of Review.`,
        `09. Compensation has been paid in full.`,
        `\nAccordingly, I kindly request that the Order under Section 38(a) Proviso be issued to take vacant possession on behalf of the State.`,
        signatureFooter,
      ].join('\n'),
      recipientName: 'Secretary, Ministry of Lands',
      recipientAddress: '1200/6, Rajamalwatta Lane, Battaramulla.',
    };
  }

  // =========================================================================
  // 11. SECTION 38 & HANDOVER — Authentic Certificate of Acquisition & Handover
  // =========================================================================
  if (sectionCode === 'SEC_38' || sectionCode === 'SEC_HANDOVER') {
    const gaz38 = findGazetteMeta(project, 'sec_38') || findGazetteMeta(project, '38a_proviso');
    if (lang === 'si') {
      const body = [
        `1964 අංක 28 දරණ ඉඩම් අත්කර ගැනීමේ (සංශෝධන) පනතින් සංශෝධිත පරිදි ඉඩම් අත්කර ගැනීමේ පනතේ (460 වැනි පරිච්ඡේදය)`,
        `ඉඩම් අත්කර ගැනීමේ සහතික පත්‍රයයි.`,
        '',
        `"${projTitle}" අත්කර ගැනීමට අදාලව ගරු ඉඩම් අමාත්‍යතුමා විසින් අංක ${gaz38?.gazette_no || gazetteNo} හා ${gaz38?.gazette_date || '........................'} දිනැති අති විශේෂ ගැසට් පත්‍රයේ පළ කරන ලද ආඥාව අනුව ඉඩම් අත්කර ගැනීමට ${district} දිස්ත්‍රික්කයේ ${dsDivision} ප්‍රාදේශීය ලේකම් වන මා වෙත බලය පවරා ඇත.`,
        '',
        `02. එබැවින් පහත උපලේඛණයේ සඳහන් ඉඩමේ අයිතිකරුවන් විසින් පහත සඳහන් කර ඇති ඉඩමේ භුක්තිය ${letterDate} වන දින ${district} දිස්ත්‍රික්කයේ ${dsDivision} ප්‍රාදේශීය ලේකම් හෝ ඔහු විසින් බලය දෙන ලද නියෝජිතයෙකු වෙත මෙයින් භාර දෙමි.`,
        '',
        `කැබලි අංකය : ${lotNo} (${parcelNo}) | ඉඩමේ නම : ${landName} | ප්‍රමාණය : ${extent}`,
        `හිමිකරුගේ නම :\n${ownersListText}`,
        '',
        `ඉඩම් අත්කර ගැනීමේ පනතේ 38 වැනි වගන්තිය / 38(අ) අතුරු විධානය යටතේ ආඥාව මඟින් නියම කරනු ලැබූ ${dsDivision} ප්‍රාදේශීය ලේකම් වෙත ${province} පළාතේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ, ${gnDiv} ග්‍රාම නිලධාරි වසමේ, ${village} ගමේ පිහිටියා වූ ද:`,
        boundariesBlock,
        `යන මායිම් ඇතුළත පිහිටියා වූ ද, ${extent} විශාල වූ සර්වේ ජනරාල් නියෝග අංක ${planNo} දරණ ප්‍රගමන අනුරේඛනයේ / පිඹුරේ කැබලි අංක ${lotNo} වශයෙන් පෙන්නුම් කරන්නා වූ ${landName} නමැති ඉඩමේ භුක්තිය ශ්‍රී ලංකා ජනරජය වෙනුවෙන් මෙදින භාරගත් බවත් මෙයින් සහතික කරමි.`,
        '',
        `භාර දුන් බවට (හිමිකරු)                 භාරගත් බවට (ප්‍රාදේශීය ලේකම් නියෝජිත)`,
        `අත්සන : .........................       අත්සන : .........................`,
        `නම     : .........................       නම     : .........................`,
        `දිනය   : ${letterDate}                   දිනය   : ${letterDate}`,
        '',
        `ඉහතින් විස්තර කර ඇති ඉඩමේ භුක්තිය ${officeName}න් ${letterDate} වෙනි දින ${reqAgency} වෙනුවෙන් ........................................... වන මම මෙයින් භාර ගතිමි.`,
        '',
        `භාර දුන් බවට (${signatoryBlock})       භාරගත් බවට (${reqAgency})`,
        `අත්සන : .........................       අත්සන : .........................`,
        `නම / තනතුර : .........................  නම / තනතුර : .........................`,
      ].join('\n');
      return { subject: `${getNoticeOptionLegalTitle(sectionDef, 'si')} — ${parcelNo}`, body, recipientName: reqAgency, recipientAddress };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          '',
          `"${projTitle}" திட்டத்திற்காக வர்த்தமானி இல. ${gaz38?.gazette_no || gazetteNo} (${gaz38?.gazette_date || letterDate}) கட்டளையின்படி ${dsDivision} பிரதேச செயலாளருக்கு அதிகாரம் அளிக்கப்பட்டுள்ளது.`,
          commonSchedule,
          `\nஉரிமையாளர்கள்:\n${ownersListText}`,
          `\nமேற்படி காணியின் உடைமை ${letterDate} அன்று இலங்கைக் குடியரசு சார்பாகப் பொறுப்பேற்கப்பட்டு, ${reqAgency} நிறுவனத்திடம் ஒப்படைக்கப்பட்டது என இத்தால் அத்தாட்சிப்படுத்தப்படுகிறது.`,
          `\nஒப்படைத்தவர் (${signatoryBlock}): ......................    பொறுப்பேற்றவர் (${reqAgency}): ......................`,
        ].join('\n'),
        recipientName: reqAgency,
        recipientAddress,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        '',
        `By Gazette Order No. ${gaz38?.gazette_no || gazetteNo} (${gaz38?.gazette_date || letterDate}) for "${projTitle}", the Divisional Secretary of ${dsDivision} is authorized to take possession on behalf of the Republic of Sri Lanka.`,
        commonSchedule,
        `\nClaimants:\n${ownersListText}`,
        `\nIt is hereby certified that possession of the above land parcel was formally taken on ${letterDate} on behalf of the State and handed over to ${reqAgency}.`,
        `\nHanded Over By (${signatoryBlock}): ......................    Taken Over By (${reqAgency}): ......................`,
      ].join('\n'),
      recipientName: reqAgency,
      recipientAddress,
    };
  }

  // =========================================================================
  // 12. SUB_44_1 — Authentic Certificate of Transfer under Section 44
  // =========================================================================
  if (sectionCode === 'SUB_44_1') {
    if (lang === 'si') {
      const body = [
        `44 වන වගන්තිය යටතේ ඉඩමක් පැවරීමේ සහතික පත්‍රයයි`,
        `යොමු අංකය :- ${acqRef}`,
        '',
        `මීට යාකර තිබෙන පළමුවන උපලේඛණයෙහි විස්තර දක්වා ඇති ඉඩම් කොටස ${reqAgency} කාර්යයක් සඳහා එම ආයතනයට වුවමනා බැවින්,`,
        `එම ඉඩම, ඉඩම් අත්කර ගැනීමේ පනත යටතේ "${projTitle}" සඳහා අත්කර ගන්නා ලදි.`,
        `${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් ධූරය දරණ ලද මා විසින් ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජය වෙනුවෙන් එම ඉඩමේ භුක්තිය භාරගෙන තිබෙන බැවින් ද,`,
        `මෙහි දැක්වෙන දෙවෙනි උපලේඛණයෙහි දක්වා ඇති කොන්දේසි සහ නියමයන්ට යටත් කොට එකී පනතේ 44 වෙනි වගන්තියෙන් මා කෙරෙහි පැවරී ඇති බලතල පිට එකී ඉඩම ${reqAgency} වෙත මේ සහතික පත්‍රයෙන් පවරා දෙමි.`,
        '',
        `================ පළමුවන උපලේඛණය (ඉඩම පිළිබඳ විස්තර) ================`,
        `${province} පළාතේ, ${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ ${village} (${gnDiv}) ගමේ පිහිටි ${district} දිස්ත්‍රික් මිනින්දෝරු අධිකාරි විසින් පිළියෙළ කරන ලද ${planNo} දරන සැලැස්මේ අංක ${lotNo} (${parcelNo}) ලෙස ${landName} නැමති ${extent} ක් වූ ඉඩම් කැබැල්ල.`,
        boundariesBlock,
        `• පෙර ලියාපදිංචිය : ............................................`,
        `• දිනය            : ${letterDate}`,
        '',
        `================ දෙවෙනි උපලේඛණය (කොන්දේසි සහ සීමා) ================`,
        `❖ අත්පත් කර ගන්නා ලද ඉඩම මහජන කටයුත්තක් හැර වෙනත් කටයුත්තකට යොදා නොගත යුතුය.`,
        signatureFooter,
      ].join('\n');
      return { subject: `44 වන වගන්තිය යටතේ ඉඩමක් පැවරීමේ සහතික පත්‍රයයි — ${parcelNo}`, body, recipientName: reqAgency, recipientAddress: `${reqAgency}, ${district}.` };
    }
    if (lang === 'ta') {
      return {
        subject: `பிரிவு 44 இன் கீழ் காணி மாற்றல் சான்றிதழ் — ${parcelNo}`,
        body: [
          `பிரிவு 44 இன் கீழ் காணி மாற்றல் சான்றிதழ் | குறிப்பு இல.: ${acqRef}`,
          `முதலாம் அட்டவணையில் விவரிக்கப்பட்டுள்ள காணித் துண்டு ${reqAgency} நிறுவனத்தின் "${projTitle}" பொதுத் தேவைக்காகப் பிரிவு 44 இன் கீழ் ஒப்படைக்கப்படுகிறது.`,
          `\nமுதலாம் அட்டவணை:\n${commonSchedule}`,
          `\nஇரண்டாம் அட்டவணை (நிபந்தனைகள்): பொதுத் தேவை தவிர வேறு எதற்கும் பயன்படுத்தலாகாது.`,
          signatureFooter,
        ].join('\n'),
        recipientName: reqAgency,
        recipientAddress: `${reqAgency}, ${district}.`,
      };
    }
    return {
      subject: `Certificate of Transfer of Land under Section 44 — ${parcelNo}`,
      body: [
        `CERTIFICATE OF TRANSFER OF LAND UNDER SECTION 44 | Ref No.: ${acqRef}`,
        `By virtue of the powers vested in me under Section 44 of the Land Acquisition Act, possession of the land parcel described in the First Schedule hereto, having been taken on behalf of the Republic of Sri Lanka for "${projTitle}", is hereby transferred to ${reqAgency} subject to the conditions in the Second Schedule.`,
        `\nFIRST SCHEDULE (Particulars of Land):\n${commonSchedule}`,
        `\nSECOND SCHEDULE (Conditions & Restrictions):\n• The acquired land shall not be used for any purpose other than a public purpose.`,
        signatureFooter,
      ].join('\n'),
      recipientName: reqAgency,
      recipientAddress: `${reqAgency}, ${district}.`,
    };
  }

  // =========================================================================
  // 13. SUB_REG_SCHEDULE — First Schedule & Deed Particulars (State Registration)
  // =========================================================================
  if (sectionCode === 'SUB_REG_SCHEDULE') {
    const gaz38 = findGazetteMeta(project, '38a_proviso') || findGazetteMeta(project, 'sec_38');
    if (lang === 'si') {
      const body = [
        `පළමුවන උපලේඛනය`,
        `මගේ අංකය : ${acqRef}`,
        `ඉඩම අත්කර ගන්නා ආයතනය : ${reqAgency}`,
        `ඉඩම් අත්කර ගැනීමේ සහතික අංකය : ${planNo}  කැබලි අංක ${lotNo}`,
        '',
        `පහත උපලේඛනයෙහි සඳහන් ඉඩම් විස්තරය ඉඩම් හා ඉඩම් අත්කර ගැනීමේ පනතේ (460 වන පරිච්ඡේදය) 38 වගන්තිය (අ) අතුරු විධානය යටතේ අංක ${gaz38?.gazette_no || gazetteNo} හා ${gaz38?.gazette_date || '........................'} දිනැති ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජයේ අති විශේෂ ගැසට් පත්‍රයේ පළවූ ආඥාවේ සඳහන් ඉඩමට අදාල බවත්, මෙහි අනෙක් පිටුවේ සඳහන්ව ඇත්තේ එම ගැසට් උධෘතයේ සත්‍ය පිටපතක් බවත් මෙයින් සහතික කරමි.`,
        '',
        `මායිම් පිළිබඳ උපලේඛනය`,
        `${province} පළාතේ, ${district} දිස්ත්‍රික්කයේ, ${dsDivision} ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ, ${village} ගමේ පිහිටි අංක ${planNo} මූලික පිඹුරේ කැබලි අංක ${lotNo} (${parcelNo}) දරන ${extent} ක් වූ ${landName} නැමති ඉඩම:`,
        boundariesBlock,
        '',
        `01. ඔප්පු පිළිබඳ විස්තරය         : ........................................................`,
        `02. නොතාරිස් මහතාගේ නම         : ........................................................`,
        `03. ලියාපදිංචි කොට්ඨාසය           : ${district}`,
        `04. මෙම ඉඩමෙන් රජයට අත්කරගත් ප්‍රමාණය : ${extent}`,
        '',
        `================ ඔප්පු පිළිබඳ විස්තර ================`,
        `• පළාත               : ${province}`,
        `• දිස්ත්‍රික්කය          : ${district}`,
        `• ප්‍රාදේශීය ලේකම් කොට්ඨාසය: ${dsDivision}`,
        `• ග්‍රාම නිලධාරි වසම  : ${gnDiv}`,
        `• ගම                 : ${village}`,
        `• ඔප්පු අංකය / පත් තිරු: ........................................................`,
        `• ඉඩමේ නම           : ${landName}`,
        `• පිඹුරු හා කැබලි අංකය: ${planNo} / කැබලි ${lotNo}`,
        `• ඉඩමේ / අත්කරගත් ප්‍රමාණය: ${extent}`,
        signatureFooter,
      ].join('\n');
      return { subject: `පළමුවන උපලේඛනය හා ඔප්පු විස්තර (රජයේ අයිතිය ලියාපදිංචිය) — ${parcelNo}`, body, recipientName: 'දිස්ත්‍රික් ඉඩම් රෙජිස්ට්‍රාර්තුමා', recipientAddress: `දිස්ත්‍රික් ඉඩම් ලියාපදිංචි කාර්යාලය, ${district}.` };
    }
    if (lang === 'ta') {
      return {
        subject: `${getNoticeOptionLegalTitle(sectionDef, 'ta')} — ${parcelNo}`,
        body: [
          getNoticeOptionLegalTitle(sectionDef, 'ta'),
          `எனது இல.: ${acqRef} | நிறுவனம்: ${reqAgency} | வரைபடம்: ${planNo} | துண்டு: ${lotNo}`,
          commonSchedule,
          `\nமுன்னைய உரிமையாளர்கள்:\n${ownersListText}`,
          `\n01. உறுதி விவரம்: ..................... | 02. நொத்தாரிஸ்: ..................... | 03. பதிவுப் பிரிவு: ${district} | 04. அரச உடமையாக்கப்பட்ட அளவு: ${extent}`,
          signatureFooter,
        ].join('\n'),
        recipientName: 'மாவட்ட காணிப் பதிவாளர்',
        recipientAddress: `மாவட்ட காணிப் பதிவு அலுவலகம், ${district}.`,
      };
    }
    return {
      subject: `${getNoticeOptionLegalTitle(sectionDef, 'en')} — ${parcelNo}`,
      body: [
        getNoticeOptionLegalTitle(sectionDef, 'en'),
        `My No.: ${acqRef} | Acquiring Agency: ${reqAgency} | Plan No.: ${planNo} | Lot No.: ${lotNo}`,
        commonSchedule,
        `\nFormer Claimants / Deed Owners:\n${ownersListText}`,
        `\n01. Deed Particulars: ..................... | 02. Notary Name: ..................... | 03. Registration Division: ${district} | 04. Extent Acquired: ${extent}`,
        signatureFooter,
      ].join('\n'),
      recipientName: 'District Land Registrar',
      recipientAddress: `District Land Registry, ${district}.`,
    };
  }

  // =========================================================================
  // Statutory Gazettes (8 Gazette Formats in Si / Ta / En)
  // =========================================================================
  if (sectionDef.category === 'gazette') {
    const gazHeading = getNoticeOptionLegalTitle(sectionDef, lang);
    const gazClauseMap: Record<string, { si: string; ta: string; en: string }> = {
      GAZ_38A_PROVISO: {
        si: `1950 අංක 9 දරන ඉඩම් අත්කර ගැනීමේ පනතේ 38 වන වගන්තියේ (අ) අතුරු විධානය මඟින් පැවරී ඇති බලතල ප්‍රකාරව, පහත උපලේඛනයේ විස්තර කර ඇති ඉඩම් කොටස හදිසි පොදු කාර්යයක් සඳහා වහාම රජයට පවරා ගෙන භුක්තිය භාර ගැනීමට ඉඩම් අමාත්‍යතුමා විසින් මෙම ගැසට් නියෝගය නිකුත් කරනු ලැබේ.`,
        ta: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 38(அ) விதியின் கீழ் வழங்கப்பட்ட அதிகாரங்களின் பிரகாரம், கீழ் அட்டவணையில் விவரிக்கப்பட்டுள்ள காணித் துண்டினை அவசர பொதுத் தேவைக்காக உடனடியாக அரச உடமையாக்கி உடைமையினைப் பொறுப்பேற்க காணி அமைச்சரினால் இவ்வர்த்தமானி கட்டளை வெளியிடப்படுகிறது.`,
        en: `By virtue of the powers vested in the Minister of Lands under Proviso (a) to Section 38 of the Land Acquisition Act No. 9 of 1950, it is hereby ordered and declared by Gazette that possession of the land described in the Schedule hereto be taken immediately on behalf of the State for an urgent public purpose.`,
      },
      GAZ_SEC_33: {
        si: `1950 අංක 9 දරන ඉඩම් අත්කර ගැනීමේ පනතේ 33 වන වගන්තිය ප්‍රකාරව වන්දි / පොලී මුදල් අධිකරණයෙහි තැන්පත් කිරීම හා ඊට අදාළ හිමිකම්කරුවන් දැනුවත් කිරීම පිණිස මෙම ගැසට් නිවේදනය පළ කරනු ලැබේ.`,
        ta: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 33 இன் பிரகாரம் நட்டஈடு / வட்டித் தொகையை நீதிமன்றத்தில் வைப்பு செய்வது தொடர்பாக இவ்வர்த்தமானி அறிவிப்பு வெளியிடப்படுகிறது.`,
        en: `Notice is hereby published in the Gazette pursuant to Section 33 of the Land Acquisition Act No. 9 of 1950 regarding compensation/interest deposited in Court and notice to interested parties.`,
      },
      GAZ_SEC_38: {
        si: `1950 අංක 9 දරන ඉඩම් අත්කර ගැනීමේ පනතේ 38 වන වගන්තිය ප්‍රකාරව, පහත උපලේඛනයේ සඳහන් ඉඩම් කොටසේ සම්පූර්ණ හිමිකම හා භුක්තිය ශ්‍රී ලංකා ජනරජයට පවරා ගැනීමේ පැවරුම් ආඥාව මෙයින් ගැසට් මඟින් ප්‍රකාශයට පත් කෙරේ.`,
        ta: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 38 இன் கீழ், கீழ் அட்டவணையில் விவரிக்கப்பட்டுள்ள காணித் துண்டினை இலங்கைக் குடியரசுக்கு உரித்தாக்கும் கட்டளை இவ்வர்த்தமானி மூலம் வெளியிடப்படுகிறது.`,
        en: `By Order under Section 38 of the Land Acquisition Act No. 9 of 1950, the absolute title and possession of the land described in the Schedule hereto is hereby vested in the State.`,
      },
      GAZ_SEC_50: {
        si: `1950 අංක 9 දරන ඉඩම් අත්කර ගැනීමේ පනතේ 50 වන වගන්තිය යටතේ නිකුත් කරන ලද නියෝගය හා ඊට අදාළ ඉඩම් උපලේඛනය මෙම ගැසට් පත්‍රය මඟින් ප්‍රසිද්ධ කරනු ලැබේ.`,
        ta: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 50 இன் கீழ் வெளியிடப்பட்ட கட்டளை மற்றும் காணி அட்டவணை இவ்வர்த்தமானி மூலம் பிரசுரிக்கப்படுகிறது.`,
        en: `Notice and Schedule under Section 50 of the Land Acquisition Act No. 9 of 1950 published by Gazette.`,
      },
      GAZ_AWASATHU: {
        si: `1950 අංක 9 දරන ඉඩම් අත්කර ගැනීමේ පනතේ 39(අ) වගන්තිය යටතේ, කලින් අත්පත් කර ගන්නා ලද පහත උපලේඛනයේ සඳහන් ඉඩම් කොටස තවදුරටත් පොදු කාර්යය සඳහා අවශ්‍ය නොවන බැවින් එය අවසතු කර ආපසු පැවරීමේ ගැසට් ආඥාව මෙයින් නිකුත් කරනු ලැබේ.`,
        ta: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 39(அ) இன் கீழ், முன்னர் சுவீகரிக்கப்பட்ட கீழ் அட்டவணையில் குறிப்பிடப்பட்டுள்ள காணித் துண்டு பொதுத் தேவைக்கு அவசியமற்றதாக உள்ளதால் அதனை விடுவித்து (அவசத்து) திருப்பி ஒப்படைக்கும் வர்த்தமானி கட்டளை வெளியிடப்படுகிறது.`,
        en: `By Order under Section 39A of the Land Acquisition Act No. 9 of 1950, the land previously vested and described in the Schedule hereto is hereby divested (Awasathu) as it is no longer required for the public purpose.`,
      },
      GAZ_PRATHYADISHTTA: {
        si: `1950 අංක 9 දරන ඉඩම් අත්කර ගැනීමේ පනතේ 39 වන වගන්තිය යටතේ, පහත උපලේඛනයේ සඳහන් ඉඩම සම්බන්ධයෙන් නිකුත් කර තිබූ පැවරුම් ආඥාව ප්‍රත්‍යාදිෂ්ට (අවලංගු) කිරීමේ ගැසට් නිවේදනය මෙයින් ප්‍රකාශයට පත් කරනු ලැබේ.`,
        ta: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 39 இன் கீழ், கீழ் அட்டவணையில் உள்ள காணி தொடர்பான முன்னைய உரித்தாக்கல் கட்டளையை ரத்து செய்யும் (பிரத்தியாதிஷ்ட) வர்த்தமானி அறிவிப்பு வெளியிடப்படுகிறது.`,
        en: `By Order under Section 39 of the Land Acquisition Act No. 9 of 1950, the previous vesting order in respect of the land described in the Schedule hereto is hereby revoked (Prathyadishtta).`,
      },
    };

    const clause = gazClauseMap[sectionCode] || gazClauseMap.GAZ_38A_PROVISO;
    const scheduleHeading = lang === 'ta' ? 'அட்டவணை (SCHEDULE):' : lang === 'en' ? 'SCHEDULE OF LAND:' : 'උපලේඛනය (SCHEDULE):';

    return {
      subject: `${gazHeading} (${projCode}${parcel ? ` · ${parcelNo}` : ''})`,
      body: [
        gazHeading,
        '',
        clause[lang],
        '',
        scheduleHeading,
        commonSchedule,
        '',
        lang === 'ta' ? 'உரிமையாளர்கள் / தொடர்புடைய தரப்பினர்:' : lang === 'en' ? 'Interested Parties / Claimants:' : 'හිමිකම්කරුවන් / අදාළ පාර්ශ්ව:',
        ownersListText,
        signatureFooter,
      ].join('\n'),
      recipientName:
        lang === 'ta' ? 'அரசாங்க அச்சகர் / காணி அமைச்சின் செயலாளர்' : lang === 'en' ? 'Government Printer / Secretary, Ministry of Lands' : 'රජයේ මුද්‍රණාලයාධිපති / ඉඩම් අමාත්‍යාංශ ලේකම්',
      recipientAddress:
        lang === 'ta' ? 'அரசாங்க அச்சுத் திணைக்களம், கொழும்பு 08.' : lang === 'en' ? 'Department of Government Printing, Colombo 08.' : 'රජයේ මුද්‍රණ දෙපාර්තමේන්තුව, කොළඹ 08.',
    };
  }

  // =========================================================================
  // Remaining Sub-Section Notifications (6, 8, 15, 38A, 39, 39A, 42, 50, BI13)
  // =========================================================================
  const translatedSubStatus = tr(subStatusText || parcel?.sub_status, 'බි-13 ක්‍රියාවලි පියවර');
  const clauseByCode: Record<string, { si: { intro: string; dir: string }; ta: { intro: string; dir: string }; en: { intro: string; dir: string } }> = {
    SEC_6: {
      si: {
        intro: `ඉඩම් අත්පත් කර ගැනීමේ පනතේ 6 වන වගන්තිය ප්‍රකාරව මිනින්දෝරු දෙපාර්තමේන්තුව විසින් මූලික පිඹුර / අවසන් පිඹුර (${planNo}) සකස් කිරීම හා ඉඩමේ මායිම් ගල් සිටුවීම සිදු කරනු ලබන බව දන්වා සිටිමි.`,
        dir: `මැනුම් කටයුතු සිදු කෙරෙන අවස්ථාවේදී ඉඩමේ සැබෑ මායිම් පෙන්වා දීමට හිමිකම්කරුවන් පැමිණ සිටින ලෙස ඉල්ලා සිටිමි.`,
      },
      ta: {
        intro: `காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 6 இன் பிரகாரம் நில அளவைத் திணைக்களத்தினால் ஆரம்ப / இறுதி வரைபடம் (${planNo}) தயாரித்தல் மற்றும் எல்லைக்கல் நாட்டுதல் மேற்கொள்ளப்படும் என அறிவிக்கப்படுகிறது.`,
        dir: `அளவீட்டுப் பணிகளின் போது உரிமையாளர்கள் காணியின் எல்லைகளைக் காண்பிக்கச் சமூகமளிக்குமாறு கேட்டுக்கொள்ளப்படுகிறார்கள்.`,
      },
      en: {
        intro: `Notice is hereby given under Section 6 of the Land Acquisition Act that the Survey Department will carry out surveying and boundary demarcation to prepare Plan No. ${planNo}.`,
        dir: `Claimants and adjoining owners are requested to be present on site to point out true boundaries during survey operations.`,
      },
    },
    SEC_8: {
      si: {
        intro: `ඉඩම් අත්පත් කර ගැනීමේ පනතේ 8 වන වගන්තිය ප්‍රකාරව පහත සඳහන් ඉඩමේ හිමිකාරිත්වය, සහ-හිමිකාරිත්වය, උකස් හෝ වෙනත් බැඳීම් පිළිබඳ නිවැරදි ප්‍රකාශ ලබා ගැනීම සඳහා මෙම දැන්වීම නිකුත් කරනු ලැබේ.`,
        dir: `මෙම දැන්වීම ලැබී දින 14 ක් ඇතුළත සම්පූර්ණ හිමිකම් ප්‍රකාශය ලිඛිතව භාර දෙන ලෙස නියම කරමි.`,
      },
      ta: {
        intro: `காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 8 இன் பிரகாரம், கீழ் அட்டவணையில் உள்ள காணியின் உரிமை, இணை உரிமை, அடகு மற்றும் ஏனைய பொறுப்புகள் பற்றிய சரியான வாக்குமூலங்களைப் பெறுவதற்காக இவ்வறிவிப்பு வெளியிடப்படுகிறது.`,
        dir: `இவ்வறிவிப்பு கிடைத்த 14 நாட்களுக்குள் முழுமையான உரிமை வாக்குமூலத்தை எழுத்துமூலம் சமர்ப்பிக்கவும்.`,
      },
      en: {
        intro: `Under Section 8 of the Land Acquisition Act, you are hereby required to furnish a full written statement setting out the nature of your ownership, co-ownership, mortgages, leases, or encumbrances over the land described below.`,
        dir: `Please deliver your signed statement in writing within 14 days from the receipt of this notice.`,
      },
    },
    SUB_15: {
      si: {
        intro: `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 7 වන වගන්තිය යටතේ හිමිකම්කරුවන් කැඳවනු ලැබූවද කිසිදු හිමිකම්කරුවෙකු ඉදිරිපත් නොවූ බැවින් පනතේ 15 වන වගන්තිය ප්‍රකාරව මෙම නිවේදනය නිකුත් කර ඉඩමෙහි ප්‍රසිද්ධ කරනු ලැබේ.`,
        dir: `මෙම ඉඩම සම්බන්ධයෙන් යම් අයිතිවාසිකමක් ඇති අයෙකු වේ නම් නියමිත කාලසීමාව තුළ ${officeName} වෙත පැමිණ ඉල්ලීම් ඉදිරිපත් කරන්න.`,
      },
      ta: {
        intro: `பிரிவு 7 இன் கீழ் உரிமையாளர்கள் அழைக்கப்பட்ட போதிலும் எவரும் உரிமை கோராததால், சட்டத்தின் பிரிவு 15 இன் கீழ் இவ்வறிவித்தல் வெளியிடப்பட்டு காணியில் காட்சிப்படுத்தப்படுகிறது.`,
        dir: `இக்காணி தொடர்பில் உரிமை கோரும் எவரேனும் இருப்பின் ${officeName} இல் உரிய காலத்திற்குள் ஆவணங்களைச் சமர்ப்பிக்கவும்.`,
      },
      en: {
        intro: `Whereas no claimant appeared in response to the Section 7 notice, this notification is hereby issued and displayed on the land pursuant to Section 15 of the Land Acquisition Act No. 9 of 1950.`,
        dir: `Any person having lawful claim or interest is hereby notified to appear before ${officeName} within the statutory period.`,
      },
    },
    SEC_38A: {
      si: {
        intro: `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 38 වන වගන්තියේ (අ) අතුරු විධානය යටතේ හදිසි පොදු කාර්ය අවශ්‍යතාවක් මත පහත සඳහන් ඉඩමේ භුක්තිය වහාම රජයට භාර ගැනීම සඳහා ගැසට් නිවේදනය නිකුත් කර ඇති බව මෙයින් දන්වා සිටිමි.`,
        dir: `හදිසි භුක්තිය භාර ගැනීමට නියමිත දිනයේදී අදාළ ආයතනය වෙත ඉඩම භාර දීමට කටයුතු කෙරෙන අතර, වන්දි හා ව්‍යවස්ථාපිත පොලී ගෙවීම ඉදිරි ක්‍රියාපටිපාටිය අනුව සිදු කරනු ලැබේ.`,
      },
      ta: {
        intro: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் பிரிவு 38(அ) அவசர விதியின் கீழ் பொதுத் தேவைக்காக கீழ்வரும் காணியின் உடைமையை உடனடியாகப் பொறுப்பேற்க வர்த்தமானி வெளியிடப்பட்டுள்ளது.`,
        dir: `குறித்த திகதியில் உடைமை பொறுப்பேற்கப்பட்டு, நட்டஈடு மற்றும் சட்ட வட்டி விதிகளின்படி வழங்கப்படும்.`,
      },
      en: {
        intro: `Notice is hereby given under Proviso (a) to Section 38 of the Land Acquisition Act No. 9 of 1950 that Gazette Order has been published to take immediate urgent possession of the land described below.`,
        dir: `Possession will be taken on the appointed date and handed over to the requesting agency; compensation and statutory interest will follow under the Act.`,
      },
    },
    SUB_39_1: {
      si: {
        intro: `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 39(1) උප වගන්තිය ප්‍රකාරව, පහත උපලේඛනයේ සඳහන් ඉඩම සම්බන්ධ පැවරුම් ආඥාව ප්‍රත්‍යාදිෂ්ට (Revocation) කිරීමේ නියෝගය නිකුත් කර ඇති බව මෙයින් නිවේදනය කරමි.`,
        dir: `ඒ බව අදාළ ඉඩම් හිමියන් හා පාර්ශ්වකරුවන් වෙත දැනුම් දෙනු ලබන අතර ග්‍රාම නිලධාරි මඟින් ප්‍රදේශයේ ප්‍රසිද්ධ කෙරේ.`,
      },
      ta: {
        intro: `பிரிவு 39(1) இன் கீழ் இக்காணி தொடர்பான உரித்தாக்கல் கட்டளையை ரத்து செய்யும் (பிரத்தியாதிஷ்ட) வர்த்தமானி வெளியிடப்பட்டுள்ளது என அறிவிக்கப்படுகிறது.`,
        dir: `இவ்விடயம் காணி உரிமையாளர்களுக்கும் கிரா.சே. மூலம் பொதுமக்களுக்கும் அறிவிக்கப்படுகிறது.`,
      },
      en: {
        intro: `Notification is hereby issued under Sub-Section 39(1) of the Land Acquisition Act that the Vesting Order in respect of the land described below has been revoked by Gazette.`,
        dir: `All landowners and interested parties are notified accordingly.`,
      },
    },
    SUB_39A_1: {
      si: {
        intro: `පනතේ 39(අ)(1) උප වගන්තිය යටතේ, පහත සඳහන් ඉඩම් කොටස අවසතු (Divest) කර නැවත අයිතිකරුවන් වෙත භාරදීමේ ආඥාව නිකුත් කර ඇති බව මෙයින් නිවේදනය කරමි.`,
        dir: `ඉඩමේ භුක්තිය නැවත ලිඛිතව භාර ගැනීම සඳහා ${officeName} වෙත පැමිණෙන ලෙස හිමිකම්කරුවන් වෙත දන්වා සිටිමි.`,
      },
      ta: {
        intro: `பிரிவு 39(அ)(1) இன் கீழ் இக்காணித் துண்டு விடுவிக்கப்பட்டு (அவசத்து) உரிமையாளர்களிடம் திருப்பி ஒப்படைக்க கட்டளை பிறப்பிக்கப்பட்டுள்ளது என அறிவிக்கப்படுகிறது.`,
        dir: `உடைமையை எழுத்துமூலம் மீண்டும் பொறுப்பேற்க ${officeName} இல் சமூகமளிக்கவும்.`,
      },
      en: {
        intro: `Notification is hereby issued under Sub-Section 39A(1) of the Land Acquisition Act that the land parcel below has been divested (Awasathu) to be restored to its former owners.`,
        dir: `Owners are requested to attend ${officeName} to take formal written redelivery of possession.`,
      },
    },
    SUB_42: {
      si: {
        intro: `පනතේ 42 වන වගන්තිය ප්‍රකාරව රජයට පවරා ගත් පහත උපලේඛනයේ සඳහන් ඉඩම් කොටසේ නිරවුල් භුක්තිය භාරදීම සඳහා මෙම නිල නිවේදනය නිකුත් කරනු ලැබේ.`,
        dir: `නියමිත දිනට කැමැත්තෙන් ඉවත් වී නිරවුල් භුක්තිය භාර නොදුනහොත් මහේස්ත්‍රාත් අධිකරණය මඟින් පිස්කල් හරහා ඉවත් කිරීමට නීතිමය පියවර ගැනෙන බව දන්වමි.`,
      },
      ta: {
        intro: `பிரிவு 42 இன் கீழ் அரசாங்கத்திற்குச் சுவீகரிக்கப்பட்ட காணியின் தடையற்ற உடைமையை ஒப்படைக்குமாறு இவ்வறிவித்தல் வெளியிடப்படுகிறது.`,
        dir: `குறித்த திகதிக்குள் ஒப்படைக்காவிடின் நீதவான் நீதிமன்றம் மூலம் சட்ட நடவடிக்கை எடுக்கப்படும்.`,
      },
      en: {
        intro: `Notification is hereby given under Section 42 of the Land Acquisition Act requiring delivery of vacant possession of the acquired land described below.`,
        dir: `Failure to yield vacant possession will result in court ejectment proceedings through the Magistrate's Court.`,
      },
    },
    SUB_50: {
      si: {
        intro: `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනතේ 50 වන වගන්තිය යටතේ ඉඩම් අමාත්‍යාංශයෙන් ලැබුණු නියමය පරිදි පහත සඳහන් ඉඩම් කොටස පිළිබඳව අදාළ පාර්ශ්වකරුවන් වෙත මෙයින් නිවේදනය කරමි.`,
        dir: `අමාත්‍යාංශ නියමය ප්‍රකාරව ඉදිරි කටයුතු සඳහා ${officeName} වෙත සහාය වන ලෙස දන්වා සිටිමි.`,
      },
      ta: {
        intro: `பிரிவு 50 இன் கீழ் காணி அமைச்சிடமிருந்து பெறப்பட்ட கட்டளைக்கு அமைய தொடர்புடைய தரப்பினருக்கு இவ்வறிவித்தல் வழங்கப்படுகிறது.`,
        dir: `மேலதிக நடவடிக்கைகளுக்கு ${officeName} உடன் ஒத்துழைக்குமாறு கேட்டுக்கொள்கிறோம்.`,
      },
      en: {
        intro: `Notification is hereby given pursuant to Section 50 of the Land Acquisition Act in accordance with the Ministerial directive received for the land parcel below.`,
        dir: `Interested parties are requested to cooperate with ${officeName} for further compliance.`,
      },
    },
    SUB_BI13: {
      si: {
        intro: `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනත සහ බි-13 ප්‍රගති ක්‍රියාවලිය යටතේ පහත සඳහන් ඉඩම් කොටසේ වත්මන් උප වගන්ති ක්‍රියාමාර්ගය පිළිබඳව මෙයින් නිල වශයෙන් නිවේදනය කරනු ලැබේ.\n\nඅදාළ උප වගන්තිය / තත්ත්වය: ${translatedSubStatus}`,
        dir: `මෙම උප වගන්ති පියවරට අදාළව ඉදිරි නෛතික කටයුතු සඳහා නියමිත කාලසීමාව තුළ ${officeName}යේ ඉඩම් අංශය වෙත අවශ්‍ය ලේඛන / වාර්තා ඉදිරිපත් කරන ලෙස දන්වමි.`,
      },
      ta: {
        intro: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டம் மற்றும் படிவம் பி-13 நடவடிக்கையின் கீழ் இக்காணித் துண்டின் தற்போதைய துணைப்பிரிவு நிலை குறித்து இத்தால் அறிவிக்கப்படுகிறது.\n\nதுணைப்பிரிவு நிலை: ${translatedSubStatus}`,
        dir: `குறித்த கால எல்லைக்குள் தேவையான ஆவணங்களை ${officeName} காணிப் பிரிவில் சமர்ப்பிக்கவும்.`,
      },
      en: {
        intro: `Official notification is hereby issued under the Land Acquisition Act No. 9 of 1950 and Form බි-13 statutory workflow regarding the current sub-section action for the land parcel described below.\n\nActive Sub-Section / Status: ${translatedSubStatus}`,
        dir: `Please submit all required documents or reports to the Land Division of ${officeName} within the stipulated statutory period.`,
      },
    },
  };

  const entry = clauseByCode[sectionCode] || clauseByCode.SUB_BI13;
  const { intro, dir } = entry[lang];

  const scheduleHdr = lang === 'ta' ? 'அட்டவணை / விவரங்கள்:' : lang === 'en' ? 'SCHEDULE / PARTICULARS:' : 'උපලේඛනය / විස්තර:';
  const ownersHdr =
    lang === 'ta' ? 'உரிமையாளர்கள் / தொடர்புடைய தரப்பினர்:' : lang === 'en' ? 'CLAIMANTS / INTERESTED PARTIES:' : 'හිමිකම්කරුවන් / අදාළ පාර්ශ්ව:';

  const body = [getNoticeOptionLegalTitle(sectionDef, lang), '', intro, '', scheduleHdr, commonSchedule, '', ownersHdr, ownersListText, '', dir, signatureFooter].join('\n');

  const subSuffix = sectionCode === 'SUB_BI13' && (subStatusText || parcel?.sub_status) ? ` — ${translatedSubStatus}` : '';
  return {
    subject: `${getNoticeOptionLegalTitle(sectionDef, lang)}${subSuffix}`,
    body,
    recipientName,
    recipientAddress,
  };
}

export function buildStatutoryNoticeTemplate(
  params: BuildTemplateParams
): { subject: string; body: string; recipientName: string; recipientAddress: string } {
  const { docLang, ...rest } = params;
  if (docLang !== 'trilingual') {
    return buildSingleLanguageNoticeBody({ ...rest, lang: docLang });
  }

  const siPart = buildSingleLanguageNoticeBody({ ...rest, lang: 'si' });
  const taPart = buildSingleLanguageNoticeBody({ ...rest, lang: 'ta' });
  const enPart = buildSingleLanguageNoticeBody({ ...rest, lang: 'en' });

  const combinedBody = [
    '================ [ 1. සිංහල පිටපත / SINHALA ] ================',
    siPart.body,
    '',
    '[[PAGE_BREAK]]',
    '================ [ 2. தமிழ் பிரதி / TAMIL ] ================',
    taPart.body,
    '',
    '[[PAGE_BREAK]]',
    '================ [ 3. ENGLISH VERSION ] ================',
    enPart.body,
  ].join('\n');

  return {
    subject: `${siPart.subject} / ${enPart.subject}`,
    body: combinedBody,
    recipientName: siPart.recipientName,
    recipientAddress: siPart.recipientAddress,
  };
}

export type OfficialLetterTemplateCode =
  | 'custom'
  | 'state_registration'
  | 'sec44_transfer'
  | 'survey_requisition'
  | 'order_38a_request'
  | 'court_deposit_d25';

function buildSingleLangOfficialLetter({
  templateCode,
  lang,
  project,
  parcel,
  owners,
  officeSettings,
  signatoryTitle,
}: {
  templateCode: Exclude<OfficialLetterTemplateCode, 'custom'>;
  lang: Language;
  project?: LandProject;
  parcel?: LandParcel;
  owners: LandPerson[];
  officeSettings: OfficeSettings;
  signatoryTitle?: string;
}): { recipientName: string; recipientAddress: string; subject: string; body: string } {
  if (templateCode === 'survey_requisition') {
    return buildSingleLanguageNoticeBody({
      sectionCode: 'SUB_6_SURVEY_REQ',
      lang,
      project,
      parcel,
      owners,
      totalComp: 0,
      letterDate: new Date().toISOString().slice(0, 10),
      officeSettings,
      signatoryTitle,
    });
  }
  if (templateCode === 'order_38a_request') {
    return buildSingleLanguageNoticeBody({
      sectionCode: 'SUB_38A_REQ',
      lang,
      project,
      parcel,
      owners,
      totalComp: 0,
      letterDate: new Date().toISOString().slice(0, 10),
      officeSettings,
      signatoryTitle,
    });
  }
  if (templateCode === 'court_deposit_d25') {
    return buildSingleLanguageNoticeBody({
      sectionCode: 'SUB_33_D25',
      lang,
      project,
      parcel,
      owners,
      totalComp: 0,
      letterDate: new Date().toISOString().slice(0, 10),
      officeSettings,
      signatoryTitle,
    });
  }

  const tr = (val: string | undefined | null, fallback = '') => {
    const src = (val || '').trim();
    if (!src) return fallback;
    return translateDynamicField(src, lang);
  };

  const geo = getGeoContext(lang, officeSettings, project, parcel);
  const { district, dsDivision, province, gnDiv, village, parcelNo, lotNo, landName, planNo, extent, projTitle, projCode, reqAgency, gazetteNo } = geo;
  const ownerText = owners.length
    ? owners.map((o) => `${tr(o.person_name)} (NIC: ${o.nic_number || '—'})`).join(', ')
    : lang === 'ta'
      ? 'கோப்பில் உள்ளவாறு'
      : lang === 'en'
        ? 'As per title inquiry file'
        : 'හිමිකරු විස්තර ගොනුවේ පරිදි';

  const boundaries = [
    parcel?.boundary_north ? `${lang === 'en' ? 'N' : lang === 'ta' ? 'வ' : 'උ'}: ${tr(parcel.boundary_north)}` : '',
    parcel?.boundary_east ? `${lang === 'en' ? 'E' : lang === 'ta' ? 'கி' : 'නැ'}: ${tr(parcel.boundary_east)}` : '',
    parcel?.boundary_south ? `${lang === 'en' ? 'S' : lang === 'ta' ? 'தெ' : 'ද'}: ${tr(parcel.boundary_south)}` : '',
    parcel?.boundary_west ? `${lang === 'en' ? 'W' : lang === 'ta' ? 'மே' : 'බ'}: ${tr(parcel.boundary_west)}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  if (templateCode === 'state_registration') {
    if (lang === 'ta') {
      return {
        recipientName: 'மாவட்ட காணிப் பதிவாளர் / நில அளவை அத்தியட்சகர்',
        recipientAddress: `மாவட்ட காணிப் பதிவு அலுவலகம்,\n${district}.`,
        subject: `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டத்தின் கீழ் அரச உரிமையைப் பதிவு செய்தல் - ${projTitle} (${parcelNo})`,
        body: `ஐயா / அம்மணி,\n\n"${projTitle}" (குறியீடு: ${projCode}) திட்டத்திற்காக பிரிவு 38 / 38(அ) கீழ் சுவீகரிக்கப்பட்ட கீழ்வரும் காணித் துண்டினை இலங்கைக் குடியரசின் பெயரில் பதிவு செய்து உரிய படிவத்தை இவ்அலுவலகத்திற்கு அனுப்பி வைக்குமாறு கேட்டுக்கொள்கிறேன்.\n\nமுதலாம் அட்டவணை / காணி & உறுதி விவரம்:\n• மாகாணம் / மாவட்டம் / பிரதேச செயலகம்: ${province} / ${district} / ${dsDivision}\n• கிராமம் / கி.சே. பிரிவு: ${village} | ${gnDiv}\n• வர்த்தமானி இல.: ${gazetteNo}\n• வரைபட இல. (PP/Plan): ${planNo}\n• துண்டு இல. / பெயர்: ${lotNo} - ${landName} (${parcelNo})\n• பரப்பளவு: ${extent}\n• நான்கு எல்லைகள்: ${boundaries || 'வரைபடத்தின்படி'}\n• முன்னைய உரிமையாளர்: ${ownerText}\n\nஅரச உரிமைப் பதிவின் பின்னர் திருப்பி அனுப்பப்படும் படிவத்தை விரைவில் எமக்கு அனுப்பி வைக்குமாறு அன்புடன் கேட்டுக்கொள்கிறேன்.`,
      };
    }
    if (lang === 'en') {
      return {
        recipientName: 'District Land Registrar / Superintendent of Surveys',
        recipientAddress: `District Land Registry,\n${district}.`,
        subject: `Registration of State Title under Land Acquisition Act No. 9 of 1950 - ${projTitle} (${parcelNo})`,
        body: `Sir / Madam,\n\nI kindly request that the following land parcel, vested in the State under Section 38 / Proviso 38(a) of the Land Acquisition Act for "${projTitle}" (Project Code: ${projCode}), be registered in the name of the Republic of Sri Lanka and the corresponding confirmation form returned to this office.\n\nFirst Schedule / Deed & Boundary Particulars:\n• Province / District / DS Division: ${province} / ${district} / ${dsDivision}\n• Village / GN Division: ${village} | ${gnDiv}\n• Gazette Reference: ${gazetteNo}\n• Plan No. (PP / Survey): ${planNo}\n• Lot & Land Name: ${lotNo} - ${landName} (${parcelNo})\n• Extent: ${extent}\n• Four Boundaries: ${boundaries || 'As per Survey Plan'}\n• Former Owner(s): ${ownerText}\n\nCopies of the relevant Gazettes and Survey Plan are attached herewith. Please forward the State Registration Form upon completion.`,
      };
    }
    return {
      recipientName: 'දිස්ත්‍රික් ඉඩම් රෙජිස්ට්‍රාර්තුමා / මිනුම් අධිකාරිතුමා',
      recipientAddress: `දිස්ත්‍රික් ඉඩම් ලියාපදිංචි කාර්යාලය,\n${district}.`,
      subject: `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනත යටතේ රජයේ අයිතිය ලියාපදිංචි කිරීම - ${projTitle} (${parcelNo})`,
      body: `මහත්මයාණෙනි / මහත්මියනි,\n\n"${projTitle}" (ව්‍යාපෘති කේතය: ${projCode}) සඳහා ඉඩම් අත්පත් කර ගැනීමේ පනතේ 38 වගන්තිය / 38(අ) අතුරු විධාන යටතේ පවරා ගන්නා ලද පහත සඳහන් ඉඩම් කොටස ශ්‍රී ලංකා ජනරජය නමින් ලියාපදිංචි කර අදාළ ආකෘති පත්‍රය මෙම කාර්යාලය වෙත එවන මෙන් කාරුණිකව දන්වමි.\n\nපළමුවන උපලේඛනය හා ඔප්පු පිළිබඳ විස්තර:\n• පළාත / දිස්ත්‍රික්කය / ප්‍රා.ලේ. කොට්ඨාසය: ${province} / ${district} / ${dsDivision}\n• ගම හා GN වසම: ${village} | ${gnDiv}\n• ගැසට් අංකය: ${gazetteNo}\n• පිඹුරු අංකය (PP / Plan): ${planNo}\n• කැබලි අංකය හා ඉඩමේ නම: ${lotNo} - ${landName} (${parcelNo})\n• භූමි ප්‍රමාණය: ${extent}\n• හතර මායිම්: ${boundaries || 'සිතියම / පිඹුර පරිදි'}\n• හිටපු හිමිකරු: ${ownerText}\n• ඔප්පු / පත් තිරු / නොතාරිස් විස්තර: [අවශ්‍ය නම් ඇතුළත් කරන්න]\n\nමෙය සමඟ අදාළ ගැසට් උධෘත සත්‍ය පිටපත් සහතිකය හා පිඹුරු පිටපත් අමුණා එවන අතර, රජයේ අයිතිය ලියාපදිංචි කිරීමෙන් පසු ආපසු එවන ලද ආකෘති පත්‍රය හැකි ඉක්මනින් මෙම කාර්යාලය වෙත ලබා දෙන මෙන් ඉල්ලා සිටිමි.`,
    };
  }

  // sec44_transfer
  const inst = reqAgency;
  if (lang === 'ta') {
    return {
      recipientName: `தலைவர் / பணிப்பாளர் / செயலாளர்,\n${inst}`,
      recipientAddress: `${inst},\n${district}.`,
      subject: `பிரிவு 44 இன் கீழ் காணி மாற்றல் & சான்றிதழ் - ${projTitle} (${parcelNo})`,
      body: `ஐயா / அம்மணி,\n\n${inst} இன் வேண்டுகோளின்படி "${projTitle}" (குறியீடு: ${projCode}) திட்டத்திற்காக சுவீகரிக்கப்பட்டு அரசாங்கத்திற்கு உரித்தாக்கப்பட்ட கீழ்வரும் காணித் துண்டினை சட்டத்தின் பிரிவு 44 இன் பிரகாரம் தங்கள் நிறுவனத்திற்கு மாற்றி வழங்க நடவடிக்கை எடுக்கப்பட்டுள்ளது.\n\nமுதலாம் அட்டவணை (காணி விவரம்):\n• திட்டக் குறியீடு: ${projCode}\n• வரைபட இல.: ${planNo}\n• துண்டு இல. / பெயர்: ${lotNo} - ${landName} (${parcelNo})\n• பரப்பளவு: ${extent}\n• கிராமம் / கி.சே. பிரிவு: ${village} / ${gnDiv}\n• வர்த்தமானி இல.: ${gazetteNo}\n• நான்கு எல்லைகள்: ${boundaries || 'வரைபடத்தின்படி'}\n\nஇரண்டாம் அட்டவணை (நிபந்தனை): இக்காணி பொதுத் தேவை தவிர வேறு எதற்கும் பயன்படுத்தலாகாது.\n\nஇக்காணியைப் பொறுப்பேற்கும் உத்தியோகபூர்வ கடிதத்தை இவ்அலுவலகத்திற்கு அனுப்பி வைக்குமாறு கேட்டுக்கொள்கிறேன்.`,
    };
  }
  if (lang === 'en') {
    return {
      recipientName: `Chairman / Director / Secretary,\n${inst}`,
      recipientAddress: `${inst},\n${district}.`,
      subject: `Transfer of Vested Land & Certificate under Section 44 - ${projTitle} (${parcelNo})`,
      body: `Sir / Madam,\n\nPursuant to the request of ${inst} for "${projTitle}" (Code: ${projCode}), arrangements have been made under Section 44 of the Land Acquisition Act No. 9 of 1950 to transfer the following State-vested land parcel to your institution.\n\nFirst Schedule (Particulars of Land):\n• Project Code: ${projCode}\n• Plan No.: ${planNo}\n• Lot & Land Name: ${lotNo} - ${landName} (${parcelNo})\n• Extent: ${extent}\n• Village / GN Division: ${village} / ${gnDiv}\n• Gazette Reference: ${gazetteNo}\n• Four Boundaries: ${boundaries || 'As per plan'}\n\nSecond Schedule (Conditions): The acquired land shall be used solely for a public purpose.\n\nPlease issue an official confirmation letter from your institution accepting the transfer and possession under Section 44.`,
    };
  }
  return {
    recipientName: `සභාපති / අධ්‍යක්ෂ / ලේකම්,\n${inst}`,
    recipientAddress: `${inst},\n${district}.`,
    subject: `44 වන වගන්තිය යටතේ ඉඩමක් පැවරීමේ සහතික පත්‍රය හා භාරදීම - ${projTitle} (${parcelNo})`,
    body: `මහත්මයාණෙනි / මහත්මියනි,\n\n${inst} හි ඉල්ලීම පරිදි ක්‍රියාත්මක "${projTitle}" (කේතය: ${projCode}) වෙනුවෙන් ඉඩම් අත්කර ගැනීමේ පනත යටතේ අත්කර ගෙන රජය වෙනුවෙන් භුක්තිය භාරගෙන ඇති පහත පළමුවන උපලේඛණයේ සඳහන් ඉඩම් කොටස පනතේ 44 වෙනි වගන්තියෙන් මා වෙත පැවරී ඇති බලතල පිට දෙවෙනි උපලේඛණයේ කොන්දේසිවලට යටත්ව ඔබ ආයතනය වෙත පවරා දෙමි.\n\nපළමුවන උපලේඛණය (ඉඩම පිළිබඳ විස්තර):\n• ව්‍යාපෘති කේතය: ${projCode}\n• පිඹුරු අංකය: ${planNo}\n• කැබලි අංකය හා ඉඩමේ නම: ${lotNo} - ${landName} (${parcelNo})\n• භූමි ප්‍රමාණය: ${extent}\n• ගම හා GN වසම: ${village} / ${gnDiv}\n• ගැසට් අංකය: ${gazetteNo}\n• හතර මායිම්: ${boundaries || 'පිඹුර පරිදි'}\n\nදෙවෙනි උපලේඛණය (කොන්දේසි සහ සීමා):\n❖ අත්පත් කර ගන්නා ලද ඉඩම මහජන කටයුත්තක් හැර වෙනත් කටයුත්තකට යොදා නොගත යුතුය.\n\nමෙම 44 වගන්තිය යටතේ පැවරීම භාරගන්නා බවට ඔබ ආයතනයේ නිල ලිපියක් මෙම කාර්යාලය වෙත යොමු කරන මෙන් කාරුණිකව දන්වා සිටිමි.`,
  };
}

export function buildOfficialLetterTemplate({
  templateCode,
  docLang = 'si',
  project,
  parcel,
  owners,
  officeSettings,
  signatoryTitle,
}: {
  templateCode: OfficialLetterTemplateCode;
  docLang?: DocOutputLanguage;
  project?: LandProject;
  parcel?: LandParcel;
  owners: LandPerson[];
  officeSettings: OfficeSettings;
  signatoryTitle?: string;
}): { recipientName: string; recipientAddress: string; subject: string; body: string } | null {
  if (templateCode === 'custom') return null;

  if (docLang !== 'trilingual') {
    return buildSingleLangOfficialLetter({
      templateCode,
      lang: docLang,
      project,
      parcel,
      owners,
      officeSettings,
      signatoryTitle,
    });
  }

  const siLtr = buildSingleLangOfficialLetter({ templateCode, lang: 'si', project, parcel, owners, officeSettings, signatoryTitle });
  const taLtr = buildSingleLangOfficialLetter({ templateCode, lang: 'ta', project, parcel, owners, officeSettings, signatoryTitle });
  const enLtr = buildSingleLangOfficialLetter({ templateCode, lang: 'en', project, parcel, owners, officeSettings, signatoryTitle });

  const siSign = getTranslatedSignatoryBlock(signatoryTitle, officeSettings, 'si');
  const taSign = getTranslatedSignatoryBlock(signatoryTitle, officeSettings, 'ta');
  const enSign = getTranslatedSignatoryBlock(signatoryTitle, officeSettings, 'en');
  const siNeedsSign = templateCode === 'state_registration' || templateCode === 'sec44_transfer';

  return {
    recipientName: siLtr.recipientName,
    recipientAddress: siLtr.recipientAddress,
    subject: `${siLtr.subject} / ${enLtr.subject}`,
    body: [
      '================ [ 1. සිංහල පිටපත / SINHALA ] ================',
      siLtr.subject,
      '',
      siLtr.body,
      ...(siNeedsSign ? ['', `මෙයට විශ්වාසී,\n${siSign}`] : []),
      '',
      '[[PAGE_BREAK]]',
      '================ [ 2. தமிழ் பிரதி / TAMIL ] ================',
      `பெறுநர்: ${taLtr.recipientName}\n${taLtr.recipientAddress}`,
      '',
      taLtr.subject,
      '',
      taLtr.body,
      ...(siNeedsSign ? ['', `தங்கள் உண்மையுள்ள,\n${taSign}`] : []),
      '',
      '[[PAGE_BREAK]]',
      '================ [ 3. ENGLISH VERSION ] ================',
      `To: ${enLtr.recipientName}\n${enLtr.recipientAddress}`,
      '',
      enLtr.subject,
      '',
      enLtr.body,
      ...(siNeedsSign ? ['', `Yours faithfully,\n${enSign}`] : []),
    ].join('\n'),
  };
}

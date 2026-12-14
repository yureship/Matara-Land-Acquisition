import type { Language } from '../types/landAcquisition';

export const UI_LABELS = {
  si: {
    brandTitle: 'මාතර ප්‍රා.ලේ. ඉඩම් අත්පත් පද්ධතිය',
    subBrand: '1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනත',
    dsFullName: 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය',
    navOverview: 'ප්‍රගති පුවරුව',
    navProjects: 'ව්‍යාපෘති හා දත්ත ඇතුළත් කිරීම',
    navMap: 'සිතියම සහ KML',
    navAlerts: 'කාලසීමා ඇඟවීම්',
    navReports: 'වාර්තා',
    navPaymentVerify: 'ගෙවීම් සත්‍යාපනය',
    navMedia: 'පිඹුරු හා ඡායාරූප',
    navNoticesLetters: 'දැන්වීම්, ගැසට්, නිවේදන හා ලිපි මුද්‍රණය හා බැලීම',
    navSubmissions: 'මහජන අදහස් හා පැමිණිලි',
    navUsers: 'පරිශීලක ගිණුම්',
    navOfficeSettings: 'කාර්යාල සැකසුම්',
    navDeploy: 'Cloudflare + GAS කේතය',
    backupWarning: 'මාසික සම්පූර්ණ Excel (.xlsx) උපස්ථ මතක් කිරීම',
    drive5gbWarning: 'Google Drive ගබඩා අවකාශය 5GB ට වඩා අඩුයි!',
    printReport: 'වාර්තාව මුද්‍රණය කරන්න',
    downloadBackup: 'සම්පූර්ණ Excel Backup',
    signIn: 'පද්ධතියට පිවිසෙන්න',
    signOut: 'පිටවන්න',
    switchAccount: 'පිවිසුම් පිටුව',
    landownerPortalTitle: 'ඉඩම් හිමියන්ගේ දත්ත පරීක්ෂණ ද්වාරය',
    lightMode: 'ආලෝක මාදිලිය',
    darkMode: 'අඳුරු මාදිලිය',
    newProject: '+ නව ව්‍යාපෘතියක් එක් කරන්න',
    edit: 'සංස්කරණය',
    delete: 'මකන්න',
    save: 'සුරකින්න',
    cancel: 'අවලංගු කරන්න',
    close: 'වසන්න',
    viewOnlyAo2: 'ප්‍රාදේශීය ලේකම් / සහකාර ප්‍රා.ලේ. / ඉඩම් නිලධාරී / අංශ ප්‍රධානී — සියලු තොරතුරු නිරීක්ෂණ අවසරය (සංස්කරණ සීමිතයි)',
    subjectOfficerFull: 'Subject Officer — සම්පූර්ණ දත්ත ඇතුළත් කිරීම, සංස්කරණය, මැකීම සහ මුද්‍රණය සක්‍රියයි',
    readOnlyGuard: 'දත්ත ඇතුළත් කිරීම, සංස්කරණය, මැකීම සහ මුද්‍රණය කළ හැක්කේ Subject Officer ගිණුමකට පමණි.',
  },
  ta: {
    brandTitle: 'மாத்தறை பி.செ. காணி சுவீகரிப்பு',
    subBrand: '1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டம்',
    dsFullName: 'மாத்தறை பிரதேச செயலகம்',
    navOverview: 'முதன்மைப் பலகம்',
    navProjects: 'திட்டங்கள் & தரவுப் பதிவு',
    navMap: 'வரைபடம் மற்றும் KML',
    navAlerts: 'காலக்கெடு எச்சரிக்கைகள்',
    navReports: 'அறிக்கைகள்',
    navPaymentVerify: 'கொடுப்பனவு சரிபார்ப்பு',
    navMedia: 'வரைபடங்கள் & புகைப்படம்',
    navNoticesLetters: 'அறிவிப்புகள், வர்த்தமானிகள் & கடிதங்கள்',
    navSubmissions: 'பொதுக் கருத்துகள் & முறைப்பாடுகள்',
    navUsers: 'பயனர் கணக்குகள்',
    navOfficeSettings: 'அலுவலக அமைப்புகள்',
    navDeploy: 'Cloudflare + GAS அமைப்பு',
    backupWarning: 'மாதாந்திர முழு Excel (.xlsx) காப்பு நினைவூட்டல்',
    drive5gbWarning: 'Google Drive சேமிப்பிடம் 5 GB க்கும் குறைவாக உள்ளது!',
    printReport: 'அறிக்கையை அச்சிடு',
    downloadBackup: 'முழு Excel காப்பு',
    signIn: 'உள்நுழைக',
    signOut: 'வெளியேறு',
    switchAccount: 'உள்நுழைவுப் பக்கம்',
    landownerPortalTitle: 'காணி உரிமையாளர் தகவல் தளம்',
    lightMode: 'ஒளிப் பயன்முறை',
    darkMode: 'இருள் பயன்முறை',
    newProject: '+ புதிய திட்டம் சேர்க்க',
    edit: 'திருத்து',
    delete: 'நீக்கு',
    save: 'சேமி',
    cancel: 'ரத்து செய்',
    close: 'மூடு',
    viewOnlyAo2: 'பிரதேச செயலாளர் / உதவிப் பி.செ / காணி அலுவலர் / பிரிவுத் தலைவர் — அனைத்துத் தகவல்களையும் பார்வையிடும் அனுமதி',
    subjectOfficerFull: 'Subject Officer — தரவு உள்ளீடு, திருத்தம், நீக்கம் மற்றும் அச்சிடல் அனுமதி',
    readOnlyGuard: 'தரவு உள்ளீடு, திருத்தம், நீக்கம் மற்றும் அச்சிடல் Subject Officer க்கு மட்டுமே அனுமதிக்கப்பட்டுள்ளது.',
  },
  en: {
    brandTitle: 'Matara DS Land Acquisition',
    subBrand: 'Land Acquisition Act No. 9 of 1950 & Amendments',
    dsFullName: 'Matara Divisional Secretariat',
    navOverview: 'Overview',
    navProjects: 'Projects & Data Entry',
    navMap: 'GIS Map & KML',
    navAlerts: 'SLA Alerts',
    navReports: 'Reports',
    navPaymentVerify: 'Payment Verification',
    navMedia: 'Plans & Photos',
    navNoticesLetters: 'Notices, Gazettes & Letters',
    navSubmissions: 'Submissions & Inquiries',
    navUsers: 'User Accounts',
    navOfficeSettings: 'Office Settings',
    navDeploy: 'Cloudflare + GAS Kit',
    backupWarning: 'Monthly Full Excel (.xlsx) Backup Reminder',
    drive5gbWarning: 'Google Drive Storage Below 5 GB Remaining!',
    printReport: 'Print Official Report',
    downloadBackup: 'Download Full Excel Backup',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    switchAccount: 'Login Page',
    landownerPortalTitle: 'Landowner Acquisition Status Portal',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    newProject: '+ Add New Project',
    edit: 'Edit',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    viewOnlyAo2: 'Divisional Secretary / Asst. DS / Land Officer / Section Head — Full Read-Only Inspection Access',
    subjectOfficerFull: 'Subject Officer — Full Data Entry, Edit, Delete & Print Enabled',
    readOnlyGuard: 'Data entry, editing, deletion, and printing are restricted exclusively to Subject Officers.',
  },
} as const;

export function t(lang: Language, key: keyof typeof UI_LABELS.en): string {
  return UI_LABELS[lang][key];
}

export function pickLang(lang: Language, si: string, ta: string, en: string): string {
  if (lang === 'si') return si;
  if (lang === 'ta') return ta;
  return en;
}

export function stageLabel(lang: Language, stage?: { labelSi: string; labelTa: string; labelEn: string }): string {
  if (!stage) return '—';
  return pickLang(lang, stage.labelSi, stage.labelTa, stage.labelEn);
}

export function stageResponsible(
  lang: Language,
  stage?: { responsibleSi: string; responsibleTa: string; responsibleEn: string }
): string {
  if (!stage) return '—';
  return pickLang(lang, stage.responsibleSi, stage.responsibleTa, stage.responsibleEn);
}

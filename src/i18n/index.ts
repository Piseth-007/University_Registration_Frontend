import { computed, ref, watch } from 'vue'
import type { LanguageCode } from '../types/admissions'

const LANG_STORAGE_KEY = 'urs_active_lang'

function getInitialLang(): LanguageCode {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY)
    if (saved === 'KH' || saved === 'EN') {
      return saved
    }
  }
  return 'KH'
}

export const activeLang = ref<LanguageCode>(getInitialLang())

export const isKhmer = computed(() => activeLang.value === 'KH')

export const KHMER_DICTIONARY: Record<string, string> = {}

// Normalized lookup maps (built lazily when Khmer is first activated)
const normalizedDictionary = new Map<string, string>()
const reverseKhmerMap = new Map<string, string>()
const translationCache = new Map<string, string>()
const dictionaryVersion = ref(0)

let khmerDictionaryLoaded = false
let khmerDictionaryPromise: Promise<void> | null = null

export async function ensureKhmerDictionaryLoaded(): Promise<void> {
  if (khmerDictionaryLoaded) return
  if (khmerDictionaryPromise) return khmerDictionaryPromise

  khmerDictionaryPromise = Promise.all([
    import('./khmerTranslationsPart1'),
    import('./khmerTranslationsPart2'),
    import('./khmerTranslationsPart3'),
    import('./khmerTranslationsPart4'),
    import('./khmerTranslationsPart5'),
    import('./khmerTranslationsStudentPortal'),
    import('./khmerTranslationsStaffPortal'),
  ])
    .then(([p1, p2, p3, p4, p5, studentPortal, staffPortal]) => {
      const merged: Record<string, string> = {
        ...p1.khmerTranslationsPart1,
        ...p2.khmerTranslationsPart2,
        ...p3.khmerTranslationsPart3,
        ...p4.khmerTranslationsPart4,
        ...p5.khmerTranslationsPart5,
        ...studentPortal.khmerTranslationsStudentPortal,
        ...staffPortal.khmerTranslationsStaffPortal,
      }

      for (const [en, kh] of Object.entries(merged)) {
        KHMER_DICTIONARY[en] = kh
        const norm = en.replace(/\s+/g, ' ').trim()
        const normKh = kh.replace(/\s+/g, ' ').trim()
        normalizedDictionary.set(norm, kh)
        normalizedDictionary.set(norm.toLowerCase(), kh)
        if (normKh && !reverseKhmerMap.has(normKh)) {
          reverseKhmerMap.set(normKh, en)
        }
      }

      translationCache.clear()
      khmerDictionaryLoaded = true
      dictionaryVersion.value++
    })
    .finally(() => {
      khmerDictionaryPromise = null
    })

  return khmerDictionaryPromise
}

// Common phrase & token replacements for composite or dynamic text
const PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bRoyal University of Phnom Penh\b/gi, 'សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ'],
  [/\bOffice of Admissions & Registration\b/gi, 'ការិយាល័យទទួលពាក្យចូលរៀន និងចុះឈ្មោះ'],
  [/\bOffice of Admissions & Academic Records\b/gi, 'ការិយាល័យទទួលពាក្យចូលរៀន និងកំណត់ត្រាសិក្សា'],
  [/\bOffice of Admissions & Registrar\b/gi, 'ការិយាល័យទទួលពាក្យចូលរៀន និងបញ្ជីការ'],
  [/\bOffice of Admissions\b/gi, 'ការិយាល័យទទួលពាក្យចូលរៀន'],
  [/\bAdmissions Office\b/gi, 'ការិយាល័យទទួលពាក្យចូលរៀន'],
  [/\bAdmission Office\b/gi, 'ការិយាល័យទទួលពាក្យចូលរៀន'],
  [/\bUniversity Registration System\b/gi, 'ប្រព័ន្ធចុះឈ្មោះចូលរៀនសាកលវិទ្យាល័យ'],
  [/\bStudent Portal\b/gi, 'ផតថលនិស្សិត'],
  [/\bStudent Dashboard\b/gi, 'ផ្ទាំងគ្រប់គ្រងនិស្សិត'],
  [/\bAdmission Officer\b/gi, 'មន្ត្រីទទួលពាក្យចូលរៀន'],
  [/\bAcademic Senate\b/gi, 'ក្រុមប្រឹក្សាសាកលវិទ្យាល័យ'],
  [/\bFaculty of Information Technology\b/gi, 'មហាវិទ្យាល័យបច្ចេកវិទ្យាព័ត៌មាន'],
  [/\bFaculty of Engineering\b/gi, 'មហាវិទ្យាល័យវិស្វកម្ម'],
  [/\bFaculty of Science\b/gi, 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ'],
  [/\bFaculty of Social Sciences and Humanities\b/gi, 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រសង្គម និងមនុស្សសាស្ត្រ'],
  [/\bFaculty of Social Sciences\b/gi, 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រសង្គម'],
  [/\bFaculty of Humanities\b/gi, 'មហាវិទ្យាល័យមនុស្សសាស្ត្រ'],
  [/\bFaculty of Development Studies\b/gi, 'មហាវិទ្យាល័យសិក្សាអភិវឌ្ឍន៍'],
  [/\bFaculty of Education\b/gi, 'មហាវិទ្យាល័យអប់រំ'],
  [/\bFaculty of Business and Economics\b/gi, 'មហាវិទ្យាល័យពាណិជ្ជកម្ម និងសេដ្ឋកិច្ច'],
  [/\bHigh School Certificate \(BacII\)/gi, 'សញ្ញាបត្រមធ្យមសិក្សាទុតិយភូមិ (បាក់ឌុប)'],
  [/\bHigh School Diploma \(BacII\)/gi, 'សញ្ញាបត្រមធ្យមសិក្សាទុតិយភូមិ (បាក់ឌុប)'],
  [/\bHigh School Certificate\b/gi, 'សញ្ញាបត្រមធ្យមសិក្សាទុតិយភូមិ'],
  [/\bHigh School Examination Result Slip\b/gi, 'ប័ណ្ណពិន្ទុប្រឡងមធ្យមសិក្សាទុតិយភូមិ'],
  [/\bHigh School Examination Result\b/gi, 'លទ្ធផលប្រឡងមធ្យមសិក្សាទុតិយភូមិ'],
  [/\bNational ID Card\b/gi, 'អត្តសញ្ញាណប័ណ្ណសញ្ជាតិខ្មែរ'],
  [/\bNational ID\b/gi, 'អត្តសញ្ញាណប័ណ្ណសញ្ជាតិខ្មែរ'],
  [/\bBirth Certificate\b/gi, 'សំបុត្រកំណើត'],
  [/\bStudent Portrait Photo\b/gi, 'រូបថតបេក្ខជន'],
  [/\bStudent Photograph\b/gi, 'រូបថតនិស្សិត'],
  [/\bRecommendation Letter\b/gi, 'លិខិតឧទ្ទេសនាម'],
  [/\bPersonal Information\b/gi, 'ព័ត៌មានផ្ទាល់ខ្លួន'],
  [/\bAcademic Background\b/gi, 'ប្រវត្តិការសិក្សា'],
  [/\bFaculty & Major Selection\b/gi, 'ការជ្រើសរើសមហាវិទ្យាល័យ និងជំនាញ'],
  [/\bFaculty & Major\b/gi, 'មហាវិទ្យាល័យ និងជំនាញ'],
  [/\bDocument Upload\b/gi, 'ការផ្ទុកឡើងឯកសារ'],
  [/\bReview & Submit\b/gi, 'ពិនិត្យ និងដាក់ស្នើ'],
  [/\bApplication Status\b/gi, 'ស្ថានភាពពាក្យសុំចូលរៀន'],
  [/\bEntrance Examination\b/gi, 'ការប្រឡងចូលរៀន'],
  [/\bExamination Results\b/gi, 'លទ្ធផលប្រឡង'],
  [/\bExamination Result Slip\b/gi, 'ប័ណ្ណលទ្ធផលប្រឡង'],
  [/\bExamination Admission Card\b/gi, 'ប័ណ្ណអនុញ្ញាតចូលប្រឡង'],
  [/\bMy Application\b/gi, 'ពាក្យសុំចូលរៀនរបស់ខ្ញុំ'],
  [/\bMy Profile & Settings\b/gi, 'ប្រវត្តិរូប និងការកំណត់'],
  [/\bMy Profile\b/gi, 'ប្រវត្តិរូបរបស់ខ្ញុំ'],
  [/\bHelp & Support\b/gi, 'ជំនួយ និងការគាំទ្រ'],
  [/\bNotifications\b/gi, 'ការជូនដំណឹង'],
  [/\bDashboard\b/gi, 'ផ្ទាំងគ្រប់គ្រង'],
  [/\bBachelor's Degree\b/gi, 'បរិញ្ញាបត្រ'],
  [/\bMaster's Degree\b/gi, 'បរិញ្ញាបត្រជាន់ខ្ពស់'],
  [/\bAssociate Degree\b/gi, 'បរិញ្ញាបត្ររង'],
  [/\bBachelor of Engineering\b/gi, 'បរិញ្ញាបត្រវិស្វកម្ម'],
  [/\bBachelor of Information Technology\b/gi, 'បរិញ្ញាបត្របច្ចេកវិទ្យាព័ត៌មាន'],
  [/\bBachelor of Science\b/gi, 'បរិញ្ញាបត្រវិទ្យាសាស្ត្រ'],
  [/\bBachelor of Business Administration\b/gi, 'បរិញ្ញាបត្រគ្រប់គ្រងពាណិជ្ជកម្ម'],
  [/\bBachelor of Arts\b/gi, 'បរិញ្ញាបត្រសិល្បៈ'],
  [/\bMaster of Education\b/gi, 'បរិញ្ញាបត្រជាន់ខ្ពស់អប់រំ'],
  [/\bInformation Technology\b/gi, 'បច្ចេកវិទ្យាព័ត៌មាន'],
  [/\bComputer Science\b/gi, 'វិទ្យាសាស្ត្រកុំព្យូទ័រ'],
  [/\bFull-Time\b/gi, 'ពេញម៉ោង'],
  [/\bPart-Time \/ Weekend\b/gi, 'ក្រៅម៉ោង / ចុងសប្តាហ៍'],
  [/\bPart-Time\b/gi, 'ក្រៅម៉ោង'],
  [/\bFirst Intake\b/gi, 'វគ្គទទួលពាក្យលើកទី១'],
  [/\bSecond Intake\b/gi, 'វគ្គទទួលពាក្យលើកទី២'],
  [/\bAcademic Year\b/gi, 'ឆ្នាំសិក្សា'],
  [/\bUnder Review\b/gi, 'កំពុងពិនិត្យ'],
  [/\bNeed Correction\b/gi, 'ត្រូវការកែតម្រូវ'],
  [/\bNeeds Correction\b/gi, 'ត្រូវការកែតម្រូវ'],
  [/\bNeeds Replacement\b/gi, 'ត្រូវការផ្លាស់ប្តូរឯកសារថ្មី'],
  [/\bPending Verification\b/gi, 'រង់ចាំការផ្ទៀងផ្ទាត់'],
  [/\bPending Review\b/gi, 'រង់ចាំការពិនិត្យ'],
  [/\bNot Yet Scheduled\b/gi, 'មិនទាន់កំណត់កាលវិភាគ'],
  [/\bNot Accepted\b/gi, 'មិនជាប់'],
  [/\bResubmitted\b/gi, 'បានដាក់ស្នើម្តងទៀត'],
  [/\bSubmitted\b/gi, 'បានដាក់ស្នើ'],
  [/\bApproved\b/gi, 'បានអនុម័ត'],
  [/\bVerified\b/gi, 'បានផ្ទៀងផ្ទាត់'],
  [/\bRejected\b/gi, 'ត្រូវបានបដិសេធ'],
  [/\bUploaded\b/gi, 'បានផ្ទុកឡើង'],
  [/\bUploading\b/gi, 'កំពុងផ្ទុកឡើង'],
  [/\bMissing\b/gi, 'ខ្វះឯកសារ'],
  [/\bScheduled\b/gi, 'បានកំណត់កាលវិភាគ'],
  [/\bCompleted\b/gi, 'បានបញ្ចប់'],
  [/\bCancelled\b/gi, 'ត្រូវបានលុបចោល'],
  [/\bIn Progress\b/gi, 'កំពុងដំណើរការ'],
  [/\bPending\b/gi, 'កំពុងរង់ចាំ'],
  [/\bAccepted\b/gi, 'ជាប់ជាស្ថាពរ'],
  [/\bResolved\b/gi, 'បានដោះស្រាយ'],
  [/\bUnassigned\b/gi, 'មិនទាន់ចាត់តាំង'],
  [/\bSample Student\b/gi, 'និស្សិតគំរូ'],
  [/\bSample Officer\b/gi, 'មន្ត្រីគំរូ'],
  [/\bPlaceholder\b/gi, 'គំរូ'],
  [/\bIllustrative\b/gi, 'គំរូបង្ហាញ'],
  [/\bSample\b/gi, 'គំរូ'],
  [/\bAll Faculties\b/gi, 'មហាវិទ្យាល័យទាំងអស់'],
  [/\bUnassigned Faculty\b/gi, 'មិនទាន់កំណត់មហាវិទ្យាល័យ'],
  [/\bUnassigned Major\b/gi, 'មិនទាន់កំណត់ជំនាញ'],
  [/\bMorning\b/g, 'ពេលព្រឹក'],
  [/\bAfternoon\b/g, 'ពេលរសៀល'],
  [/\bEvening\b/g, 'ពេលល្ងាច'],
  [/\bNight\b/g, 'ពេលយប់'],
  [/\bWeekend\b/g, 'ចុងសប្តាហ៍'],
]

const PATTERN_RULES: Array<[RegExp, (...args: string[]) => string]> = [
  // Staff & Admin Portal dynamic labels, counts, pagination, badges & dialogs
  [/^Faculties\s*\((\d+)\)\s*&\s*Majors\s*\((\d+)\)$/i, (_, f, m) => `មហាវិទ្យាល័យ (${f}) និងជំនាញ (${m})`],
  [/^Study\s+Shifts\s*(\*?)\s*\((\d+)\s+selected\)$/i, (_, star, n) => `វេនសិក្សា${star ? ' *' : ''} (បានជ្រើសរើស ${n})`],
  [/^Page\s+(\d+)\s+of\s+(\d+)\s*\((\d+)\s+(candidates|entries|accounts|applications|items)\)$/i, (_, a, b, total, unit) => `ទំព័រទី ${a} នៃ ${b} (${total} ${translateToKhmer(unit ?? '')})`],
  [/^\((\d+)\s+(accounts|candidates|entries|applications|items)\)$/i, (_, n, unit) => `(${n} ${translateToKhmer(unit ?? '')})`],
  [/^(\d+)\s+(majors?|total|assigned)$/i, (_, n, unit) => `${n} ${translateToKhmer(unit ?? '')}`],
  [/^Exam\s+Code:\s*(.+)$/i, (_, code) => `លេខកូដប្រឡង៖ ${code}`],
  [/^Grade:\s*(.+)$/i, (_, g) => `និទ្ទេស៖ ${g}`],
  [/^Grade\s+([A-F][+-]?|—)\s*\((.+)\)$/i, (_, g, yr) => `និទ្ទេស ${g} (${yr})`],
  [/^Assigned:\s*(.+)$/i, (_, v) => `បានចាត់តាំង៖ ${v}`],
  [/^Graded:\s*(.+)$/i, (_, v) => `បានដាក់ពិន្ទុ៖ ${v}`],
  [/^Accepted:\s*(\d+)$/i, (_, v) => `ជាប់ជាស្ថាពរ៖ ${v}`],
  [/^Approved:\s*(\d+)$/i, (_, v) => `បានអនុម័ត៖ ${v}`],
  [/^Pending:\s*(\d+)$/i, (_, v) => `កំពុងរង់ចាំ៖ ${v}`],
  [/^Need\s+Correction:\s*(\d+)$/i, (_, v) => `ត្រូវការកែតម្រូវ៖ ${v}`],
  [/^Rejected:\s*(\d+)$/i, (_, v) => `ត្រូវបានបដិសេធ៖ ${v}`],
  [/^Room:\s*(.+)$/i, (_, r) => `បន្ទប់៖ ${translateToKhmer(r ?? '')}`],
  [/^Seat:\s*(.+)$/i, (_, s) => `លេខតុ៖ ${translateToKhmer(s ?? '')}`],
  [/^Date:\s*(.+)$/i, (_, d) => `កាលបរិច្ឆេទ៖ ${translateToKhmer(d ?? '')}`],
  [/^Room\s+([A-Za-z0-9-]+)$/i, (_, r) => `បន្ទប់ ${r}`],
  [/^Seat\s+([A-Za-z0-9-]+)$/i, (_, s) => `លេខតុ ${s}`],
  [/^(.+?)\s*\/\s*Room\s+([A-Za-z0-9-]+)$/i, (_, bld, rm) => `${translateToKhmer(bld ?? '')} / បន្ទប់ ${rm}`],
  [/^(.+?),\s*(.+?),\s*Room\s+([A-Za-z0-9-]+)$/i, (_, ctr, bld, rm) => `${translateToKhmer(ctr ?? '')}, ${translateToKhmer(bld ?? '')}, បន្ទប់ ${rm}`],
  [/^Assigned\s+Exam:\s*(.+)$/i, (_, name) => `ការប្រឡងដែលបានចាត់តាំង៖ ${translateToKhmer(name ?? '')}`],
  [/^Review\s+Completed\s*[—-]\s*(.+)$/i, (_, st) => `ការពិនិត្យបានបញ្ចប់ — ${translateToKhmer(st ?? '')}`],
  [/^Decided\s+at:\s*(.+)$/i, (_, dt) => `បានសម្រេចនៅ៖ ${dt}`],
  [/^Feedback:\s*(.+)$/i, (_, fb) => `មតិយោបល់៖ ${fb}`],
  [/^View\s+([A-Z]+-\d+-\d+)\s*→?$/i, (_, ref) => `មើល ${ref} →`],
  [/^Replied\s+by\s+(.+)$/i, (_, name) => `ឆ្លើយតបដោយ ${translateToKhmer(name ?? '')}`],
  [/^Reply\s+sent\s+on\s+(.+?)\.?$/i, (_, id) => `បានផ្ញើការឆ្លើយតបលើ ${id}។`],
  [/^Approved\s+([A-Z0-9-]+)\s*\(Exam\s+Code:\s*(.+)\)\.?$/i, (_, ref, code) => `បានអនុម័ត ${ref} (លេខកូដប្រឡង៖ ${translateToKhmer(code ?? '')})។`],
  [/^Rejected\s+([A-Z0-9-]+)\.?$/i, (_, ref) => `បានបដិសេធ ${ref}។`],
  [/^Application\s+approved!\s+Exam\s+code:\s*(.+?)\.?$/i, (_, code) => `បានអនុម័តពាក្យសុំហើយ! លេខកូដប្រឡង៖ ${translateToKhmer(code ?? '')}។`],
  [/^Announcement\s+sent\s+to\s+(\d+)\s+student\(s\)\.?$/i, (_, n) => `បានផ្ញើសេចក្តីជូនដំណឹងទៅនិស្សិតចំនួន ${n} នាក់ហើយ។`],
  [/^Automatically\s+targets\s+applicants\s+within\s+your\s+assigned\s+faculty\s*\((.+)\)\.?$/i, (_, fac) => `ផ្ញើដោយស្វ័យប្រវត្តិទៅកាន់បេក្ខជនក្នុងមហាវិទ្យាល័យដែលអ្នកទទួលបន្ទុក (${translateToKhmer(fac ?? '')})។`],
  [/^Preview\s+is\s+not\s+supported\s+for\s+this\s+file\s+format\s*\((.+)\)\.?$/i, (_, fmt) => `មិនគាំទ្រការមើលជាមុនសម្រាប់ប្រភេទឯកសារនេះទេ (${fmt})។`],
  [/^Permanent\s+in\s+(\d+)s$/i, (_, s) => `លុបជាអចិន្ត្រៃយ៍ក្នុងរយៈពេល ${s} វិនាទី`],
  [/^Edit\s+User\s+#(\d+)$/i, (_, id) => `កែសម្រួលអ្នកប្រើប្រាស់ #${id}`],
  [/^Admin\s+ID:\s*(.+)$/i, (_, id) => `លេខសម្គាល់អ្នកគ្រប់គ្រង៖ ${id}`],
  [/^(User|Application|Examination|Faculty|Major|SystemSetting)\s+#(\d+)$/i, (_, kind, id) => `${translateToKhmer(kind ?? '')} #${id}`],
  [/^Created\s+(admin|staff|student)\s+user\s+(.+?)\.?$/i, (_, role, rest) => `បានបង្កើតអ្នកប្រើប្រាស់${translateToKhmer(role ?? '')} ${rest}។`],
  [/^Updated\s+user\s+(.+?)\.?$/i, (_, rest) => `បានធ្វើបច្ចុប្បន្នភាពអ្នកប្រើប្រាស់ ${rest}។`],
  [/^Request\s+failed\s+with\s+status\s+(\d+)\.?$/i, (_, code) => `សំណើបរាជ័យជាមួយលេខកូដស្ថានភាព ${code}។`],
  [/^Updated\s+account\s+for\s+(.+?)\.?$/i, (_, name) => `បានធ្វើបច្ចុប្បន្នភាពគណនីសម្រាប់ ${name}។`],
  [/^Created\s+(admin|staff|student)\s+account\s+for\s+(.+?)\.?$/i, (_, role, name) => `បានបង្កើតគណនី${translateToKhmer(role ?? '')}សម្រាប់ ${name}។`],
  [/^Deleted\s+(user|faculty|major)\s+"(.+?)"\.?$/i, (_, kind, label) => `បានលុប${translateToKhmer(kind ?? '')} "${translateToKhmer(label ?? '')}"`],
  [/^Deleted\s+(user|faculty|major)\s+(.+?)\.?$/i, (_, kind, label) => `បានលុប${translateToKhmer(kind ?? '')} ${label}`],
  [/^Restored\s+(user|faculty|major)\s+"(.+?)"\.?$/i, (_, kind, label) => `បានស្ដារឡើងវិញនូវ${translateToKhmer(kind ?? '')} "${translateToKhmer(label ?? '')}"។`],
  [/^Restored\s+(user|faculty|major)\s+(.+?)\.?$/i, (_, kind, label) => `បានស្ដារឡើងវិញនូវ${translateToKhmer(kind ?? '')} ${label}។`],
  [/^Failed\s+to\s+delete\s+(faculty|major|user)\.?$/i, (_, kind) => `បរាជ័យក្នុងការលុប${translateToKhmer(kind ?? '')}។`],
  [/^(.+?)\s+marked\s+as\s+(active|inactive)\.?$/i, (_, name, st) => `បានសម្គាល់ ${translateToKhmer(name ?? '')} ថា${translateToKhmer(st ?? '')}។`],
  [/^Delete\s+examination\s+"(.+)"\?$/i, (_, name) => `លុបការប្រឡង "${name}" មែនទេ?`],
  [/^Publish\s+official\s+results\s+for\s+"(.+)"\?\s*Students\s+will\s+be\s+notified\.$/i, (_, name) => `ផ្សព្វផ្សាយលទ្ធផលផ្លូវការសម្រាប់ "${name}" មែនទេ? និស្សិតនឹងទទួលបានការជូនដំណឹង។`],
  [/^Admissions\s+Office\s*[—-]\s*(.+)$/i, (_, fac) => `ការិយាល័យទទួលពាក្យចូលរៀន — ${translateToKhmer(fac ?? '')}`],

  // Backend-generated officer notifications & activity history sentences
  [/^New\s+application\s+([A-Z0-9-]+)\s+submitted\s+for\s+review\.?$/i, (_, ref) => `មានពាក្យសុំថ្មី ${ref} បានដាក់ស្នើសម្រាប់ពិនិត្យ។`],
  [/^Application\s+([A-Z0-9-]+)\s+has\s+been\s+resubmitted\.?$/i, (_, ref) => `ពាក្យសុំ ${ref} ត្រូវបានដាក់ស្នើម្តងទៀតហើយ។`],
  [/^(.+?)\s+submitted\s+an\s+application\s+for\s+(.+?)\.?$/i, (_, name, major) => `${name} បានដាក់ពាក្យសុំចូលរៀនសម្រាប់ ${translateToKhmer(major ?? '')}។`],
  [/^Applicant\s+(.+?)\s+has\s+updated\s+and\s+resubmitted\s+application\s+([A-Z0-9-]+)\s+for\s+(.+?)\.\s*Please\s+review\s+the\s+updated\s+information\s+and\s+documents\.?$/i, (_, name, ref, major) => `បេក្ខជន ${name} បានកែតម្រូវ និងដាក់ស្នើពាក្យសុំ ${ref} ឡើងវិញសម្រាប់ ${translateToKhmer(major ?? '')}។ សូមពិនិត្យព័ត៌មាន និងឯកសារដែលបានធ្វើបច្ចុប្បន្នភាព។`],
  [/^Applicant\s+(.+?)\s+has\s+submitted\s+a\s+new\s+application\s+\(([A-Z0-9-]+)\)\s+for\s+(.+?)\.\s*It\s+is\s+now\s+ready\s+for\s+review\s+in\s+the\s+applications\s+queue\.?$/i, (_, name, ref, major) => `បេក្ខជន ${name} បានដាក់ពាក្យសុំចូលរៀនថ្មី (${ref}) សម្រាប់ ${translateToKhmer(major ?? '')}។ ឥឡូវនេះរួចរាល់សម្រាប់ការពិនិត្យក្នុងបញ្ជីពាក្យសុំហើយ។`],
  [/^Admission\s+Officer\s+started\s+review:\s*(.+)$/i, (_, note) => `មន្ត្រីទទួលពាក្យបានចាប់ផ្តើមពិនិត្យ៖ ${note}`],
  [/^Admission\s+Officer\s+requested\s+corrections:\s*(.+)$/i, (_, reason) => `មន្ត្រីទទួលពាក្យបានស្នើសុំកែតម្រូវ៖ ${reason}`],
  [/^Officer\s+requested\s+correction\s+for\s+(.+?):\s*(.+)$/i, (_, doc, reason) => `មន្ត្រីបានស្នើសុំកែតម្រូវសម្រាប់ ${translateToKhmer(doc ?? '')}៖ ${reason}`],
  [/^Application\s+has\s+been\s+approved\s+by\s+the\s+Office\s+of\s+Admissions\.\s*Exam\s+Code\s+issued:\s*([A-Z0-9-]+)\.?$/i, (_, code) => `ពាក្យសុំត្រូវបានអនុម័តដោយការិយាល័យទទួលពាក្យចូលរៀន។ លេខកូដប្រឡង៖ ${code}។`],
  [/^Online\s+application\s+([A-Z0-9-]+)\s+completed\s+and\s+officially\s+submitted\s+for\s+(.+?)\.?$/i, (_, ref, major) => `ពាក្យសុំតាមអ៊ីនធឺណិត ${ref} ត្រូវបានបំពេញ និងដាក់ស្នើជាផ្លូវការសម្រាប់ ${translateToKhmer(major ?? '')}។`],
  [/^Online\s+application\s+([A-Z0-9-]+)\s+completed\s+and\s+officially\s+submitted\.?$/i, (_, ref) => `ពាក្យសុំតាមអ៊ីនធឺណិត ${ref} ត្រូវបានបំពេញ និងដាក់ស្នើជាផ្លូវការ។`],
  [/^Corrected\s+application\s+([A-Z0-9-]+)\s+was\s+resubmitted\s+for\s+Admissions\s+Officer\s+verification\.?$/i, (_, ref) => `ពាក្យសុំដែលបានកែតម្រូវ ${ref} ត្រូវបានដាក់ស្នើម្តងទៀតសម្រាប់មន្ត្រីទទួលពាក្យផ្ទៀងផ្ទាត់។`],
  [/^Support\s+reply\s+on\s+([A-Z0-9-]+)$/i, (_, tkt) => `ការឆ្លើយតបសំណើសុំជំនួយ ${tkt}`],

  // Generic label + numeric count e.g. "All (12)", "Uploaded Documents (4)", "Under Review (3)"
  [/^([A-Za-z][A-Za-z0-9\s&/'-]+?)\s*\((\d+)\)$/, (_, label, n) => `${translateToKhmer((label ?? '').trim())} (${n})`],

  // Existing pattern rules
  [/^Step\s+(\d+)\s+of\s+(\d+)\s*[—-]\s*(.+)$/i, (_, a, b, rest) => `ជំហានទី ${a} នៃ ${b} — ${translateToKhmer(rest ?? '')}`],
  [/^Step\s+(\d+)\s+of\s+(\d+)$/i, (_, a, b) => `ជំហានទី ${a} នៃ ${b}`],
  [/^(\d+)\/(\d+)\s+Ready$/i, (_, a, b) => `រួចរាល់ ${a}/${b}`],
  [/^(\d+)\s+majors?\s+available\s+in\s+this\s+faculty$/i, (_, n) => `មានជំនាញចំនួន ${n} នៅក្នុងមហាវិទ្យាល័យនេះ`],
  [/^(\d+)\s+study\s+modes?\s+available\s+for\s+this\s+major$/i, (_, n) => `មានវេនសិក្សាចំនួន ${n} សម្រាប់ជំនាញនេះ`],
  [/^Please\s+upload\s+required\s+documents\s+before\s+continuing:\s*(.+)$/i, (_, rest) => `សូមផ្ទុកឡើងឯកសារតម្រូវមុនពេលបន្ត៖ ${translateToKhmer(rest ?? '')}`],
  [/^Item\s+to\s+fix:\s*(.+)$/i, (_, rest) => `ចំណុចដែលត្រូវកែតម្រូវ៖ ${translateToKhmer(rest ?? '')}`],
  [/^Deadline:\s*(.+)$/i, (_, rest) => `ថ្ងៃផុតកំណត់៖ ${rest}`],
  [/^Officer\s+note:\s*(.+)$/i, (_, rest) => `កំណត់ចំណាំរបស់មន្ត្រី៖ ${rest}`],
  [/^Accepted:\s*(.+)$/i, (_, rest) => `ឯកសារដែលទទួលយក៖ ${rest}`],
  [/^Submitted\s+for\s+(.+)$/i, (_, rest) => `បានដាក់ស្នើសម្រាប់ ${translateToKhmer(rest ?? '')}`],
  [/^Slip\s+Submitted\s*\((.+)\)$/i, (_, rest) => `បានផ្ញើវិក្កយបត្រ (${translateToKhmer(rest ?? '')})`],
  [/^My\s+Applications\s*\((\d+)\)$/i, (_, n) => `ពាក្យសុំចូលរៀនរបស់ខ្ញុំ (${n})`],
  [/^Step\s+(\d+)\s*[•—-]\s*(.+)$/i, (_, num, rest) => `ជំហានទី ${num} • ${translateToKhmer(rest ?? '')}`],
  [/^(\d+)\.\s+(.+)$/, (_, num, rest) => `${num}. ${translateToKhmer(rest ?? '')}`],
  [/^Page\s+(\d+)\s+of\s+(\d+)$/i, (_, a, b) => `ទំព័រទី ${a} នៃ ${b}`],
  [/^Showing\s+(\d+)[–-](\d+)\s+of\s+(\d+)\s*(.*)$/i, (_, a, b, c, rest) => `កំពុងបង្ហាញ ${a}–${b} នៃ ${c} ${rest ? translateToKhmer(rest) : ''}`.trim()],
  [/^Showing\s+(\d+)\s+of\s+(\d+)\s*(.*)$/i, (_, a, b, rest) => `កំពុងបង្ហាញ ${a} នៃ ${b} ${rest ? translateToKhmer(rest) : ''}`.trim()],
  [/^(\d+)%\s*Complete(?:d)?$/i, (_, pct) => `បានបញ្ចប់ ${pct}%`],
  [/^(\d+)\s+DEPARTMENTS$/i, (_, n) => `${n} ដេប៉ាតឺម៉ង់`],
  [/^(\d+)\s+min\s+read$/i, (_, n) => `អាន ${n} នាទី`],
  [/^(\d+)\s+Required\s+Documents?\s+Remaining$/i, (_, n) => `នៅសល់ឯកសារតម្រូវចំនួន ${n}`],
  [/^Required documents pending upload\s*\((\d+)\s+remaining\)$/i, (_, n) => `ឯកសារតម្រូវដែលមិនទាន់ផ្ទុកឡើង (នៅសល់ ${n})`],
  [/^Conversation History\s*\((\d+)\s+Messages?\)$/i, (_, n) => `ប្រវត្តិសន្ទនា (${n} សារ)`],
  [/^Chronological activity trail\s*\((\d+)\s+events?\)$/i, (_, n) => `កំណត់ត្រាសកម្មភាពតាមលំដាប់ពេលវេលា (${n} ព្រឹត្តិការណ៍)`],
  [/^Account Status:\s*(.+)$/i, (_, st) => `ស្ថានភាពគណនី៖ ${translateToKhmer(st ?? '')}`],
  [/^Applicant ID:\s*(.+)$/i, (_, id) => `លេខសម្គាល់បេក្ខជន៖ ${id}`],
  [/^Student ID:\s*(.+)$/i, (_, id) => `លេខសម្គាល់និស្សិត៖ ${id}`],
  [/^Officer ID:\s*(.+)$/i, (_, id) => `លេខសម្គាល់មន្ត្រី៖ ${id}`],
  [/^Reference Number:\s*(.+)$/i, (_, id) => `លេខយោង៖ ${id}`],
  [/^Reference:\s*(.+)$/i, (_, id) => `លេខយោង៖ ${id}`],
  [/^Academic Year\s+(.+)$/i, (_, yr) => `ឆ្នាំសិក្សា ${yr}`],
  [/^Duration:\s*(.+)$/i, (_, d) => `រយៈពេលសិក្សា៖ ${translateToKhmer(d ?? '')}`],
  [/^Mode:\s*(.+)$/i, (_, m) => `របៀបសិក្សា៖ ${translateToKhmer(m ?? '')}`],
  [/^Faculty:\s*(.+)$/i, (_, f) => `មហាវិទ្យាល័យ៖ ${translateToKhmer(f ?? '')}`],
  [/^Major:\s*(.+)$/i, (_, m) => `ជំនាញ៖ ${translateToKhmer(m ?? '')}`],
  [/^Degree:\s*(.+)$/i, (_, d) => `កម្រិតសញ្ញាបត្រ៖ ${translateToKhmer(d ?? '')}`],
  [/^Category:\s*(.+)$/i, (_, c) => `ប្រភេទ៖ ${translateToKhmer(c ?? '')}`],
  [/^By:\s*(.+)$/i, (_, b) => `ដោយ៖ ${translateToKhmer(b ?? '')}`],
  [/^From:\s*(.+)$/i, (_, f) => `ពី៖ ${translateToKhmer(f ?? '')}`],
  [/^Set\s+(.+)$/i, (_, st) => `កំណត់ជា ${translateToKhmer(st ?? '')}`],
  [/^Contact\s+(.+)$/i, (_, off) => `ទាក់ទង ${translateToKhmer(off ?? '')}`],
  [/^Editing Locked\s*[—-]\s*(.+)\s+Status$/i, (_, st) => `បានចាក់សោការកែសម្រួល — ស្ថានភាព ${translateToKhmer(st ?? '')}`],
  [/^Last saved at\s+([^.]+)\.(.*)$/i, (_, time, rest) => `បានរក្សាទុកចុងក្រោយនៅម៉ោង ${time}។ ${rest ? translateToKhmer(rest.trim()) : ''}`.trim()],
  [/^Submitted\s*•\s*(.+)$/i, (_, dt) => `បានដាក់ស្នើ • ${dt}`],
  [/^Support Request Submitted Successfully\s*[—-]\s*Ticket\s+(.+)$/i, (_, id) => `បានដាក់ស្នើសំណើសុំជំនួយដោយជោគជ័យ — លេខសម្គាល់ ${id}`],
  [/^Preferences saved\s*\((.+)\s+language\s*&\s*notification settings updated\)\.$/i, (_, lang) => `បានរក្សាទុកចំណូលចិត្ត (បានធ្វើបច្ចុប្បន្នភាពភាសា ${translateToKhmer(lang ?? '')} និងការកំណត់ការជូនដំណឹង)។`],
]

export function translateToKhmer(input: string): string {
  if (!input) return input
  const trimmed = input.replace(/\s+/g, ' ').trim()
  if (!trimmed || !/[A-Za-z]/.test(trimmed)) {
    return input
  }

  // Preserve leading/trailing whitespace
  const leadingMatch = input.match(/^\s*/)
  const trailingMatch = input.match(/\s*$/)
  const leading = leadingMatch ? leadingMatch[0] : ''
  const trailing = trailingMatch ? trailingMatch[0] : ''

  // 0. Memoized result cache
  const cached = translationCache.get(trimmed)
  if (cached !== undefined) {
    return `${leading}${cached}${trailing}`
  }

  // 1. Exact or case-insensitive dictionary match
  const direct = KHMER_DICTIONARY[trimmed] ?? normalizedDictionary.get(trimmed) ?? normalizedDictionary.get(trimmed.toLowerCase())
  if (direct) {
    translationCache.set(trimmed, direct)
    return `${leading}${direct}${trailing}`
  }

  // 1b. Handle structural prefix/suffix wrappers (e.g. "+ Schedule Exam", "← Back", "View All →",
  // "Academic Year:", "Exam Name *", "Tickets (", "• Assigned Scope:", "Active •", "Saving…")
  const wrapperMatch = trimmed.match(/^([+←•]\s*)?(.+?)(\s*(?:→|:|\*|\(|\.\.\.|…|•))?$/)
  if (wrapperMatch) {
    const pre = wrapperMatch[1] ?? ''
    const core = (wrapperMatch[2] ?? '').trim()
    const suf = wrapperMatch[3] ?? ''
    if ((pre || suf) && core && core !== trimmed) {
      const coreDirect =
        KHMER_DICTIONARY[core] ??
        normalizedDictionary.get(core) ??
        normalizedDictionary.get(core.toLowerCase())
      if (coreDirect) {
        const khSuf = suf === ':' ? '៖' : suf
        const translated = `${pre}${coreDirect}${khSuf}`
        translationCache.set(trimmed, translated)
        return `${leading}${translated}${trailing}`
      }
    }
  }

  // 2. Pattern rules
  for (const [regex, replacer] of PATTERN_RULES) {
    const m = trimmed.match(regex)
    if (m) {
      const translated = replacer(...m)
      translationCache.set(trimmed, translated)
      return `${leading}${translated}${trailing}`
    }
  }

  // 3. Multi-part strings separated by " • "
  if (trimmed.includes(' • ')) {
    const translated = trimmed.split(' • ').map((p) => translateToKhmer(p.trim())).join(' • ')
    translationCache.set(trimmed, translated)
    return `${leading}${translated}${trailing}`
  }

  // 3b. Label with parenthetical qualifier e.g. "Bachelor's Degree (Morning)"
  const parenMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9\s&/'-]+?)\s*\(([^()]+)\)$/)
  if (parenMatch) {
    const left = (parenMatch[1] ?? '').trim()
    const inner = (parenMatch[2] ?? '').trim()
    const leftTr = translateToKhmer(left)
    const innerTr = translateToKhmer(inner)
    if (leftTr !== left || innerTr !== inner) {
      const translated = `${leftTr} (${innerTr})`
      translationCache.set(trimmed, translated)
      return `${leading}${translated}${trailing}`
    }
  }

  // 3c. Comma-separated translatable tokens (e.g. "Morning, Evening, Night")
  if (trimmed.includes(', ') && !trimmed.includes('.')) {
    const parts = trimmed.split(', ')
    if (parts.length >= 2 && parts.length <= 6) {
      const translatedParts = parts.map((p) => {
        const pt = p.trim()
        return (
          KHMER_DICTIONARY[pt] ??
          normalizedDictionary.get(pt) ??
          normalizedDictionary.get(pt.toLowerCase()) ??
          pt
        )
      })
      if (translatedParts.some((tp, i) => tp !== parts[i]?.trim())) {
        const translated = translatedParts.join(', ')
        translationCache.set(trimmed, translated)
        return `${leading}${translated}${trailing}`
      }
    }
  }

  // 4. Apply phrase replacements for longer prose/descriptions/composite strings
  let result = trimmed
  for (const [regex, replacement] of PHRASE_REPLACEMENTS) {
    result = result.replace(regex, replacement)
  }

  translationCache.set(trimmed, result)
  return `${leading}${result}${trailing}`
}

export function t(text: string): string {
  if (activeLang.value === 'EN') {
    return text
  }
  // Track dictionaryVersion so reactive templates update once lazy chunks load
  void dictionaryVersion.value
  if (!khmerDictionaryLoaded) {
    void ensureKhmerDictionaryLoaded()
  }
  return translateToKhmer(text)
}

export function setLanguage(lang: LanguageCode): void {
  activeLang.value = lang
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang)
    document.documentElement.lang = lang === 'KH' ? 'km' : 'en'
  }
  if (lang === 'KH' && !khmerDictionaryLoaded) {
    void ensureKhmerDictionaryLoaded()
  }
}

export function toggleLanguage(): void {
  setLanguage(activeLang.value === 'EN' ? 'KH' : 'EN')
}

export function formatLocaleDateTime(
  iso: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
  fallback = '—',
): string {
  if (!iso) return fallback
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return fallback
  const locale = activeLang.value === 'KH' ? 'km-KH' : 'en-US'
  return d.toLocaleString(locale, options)
}

export function formatLocaleDate(
  iso: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
  fallback = '—',
): string {
  if (!iso) return fallback
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return fallback
  const locale = activeLang.value === 'KH' ? 'km-KH' : 'en-US'
  return d.toLocaleDateString(locale, options)
}

export function useI18n() {
  return {
    activeLang,
    isKhmer,
    setLanguage,
    toggleLanguage,
    t,
    formatLocaleDate,
    formatLocaleDateTime,
  }
}

// Reactive DOM & Attribute Translation Engine so every single text node,
// placeholder, title, option, and dynamic element across all 22 views and 102 components
// automatically translates when activeLang is 'KH' and restores when 'EN'.
const originalTextNodeMap = new WeakMap<Text, string>()
const lastTranslatedTextNodeMap = new WeakMap<Text, string>()
const originalAttrMap = new WeakMap<Element, Map<string, string>>()
const lastTranslatedAttrMap = new WeakMap<Element, Map<string, string>>()

const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'SVG', 'PATH'])

function shouldSkipTextNode(node: Text): boolean {
  const parent = node.parentElement
  if (!parent) return true
  if (SKIP_TAGS.has(parent.tagName)) return true
  if (parent.closest('[data-no-i18n="true"]')) return true
  return false
}

function processTextNode(node: Text, lang: LanguageCode): void {
  if (shouldSkipTextNode(node)) return
  const currentVal = node.nodeValue ?? ''
  if (!currentVal.trim()) return

  const lastTranslated = lastTranslatedTextNodeMap.get(node)
  // If Vue updated this text node since our last translation, record the new original English text
  if (lastTranslated === undefined || currentVal !== lastTranslated) {
    const trimmedCurr = currentVal.replace(/\s+/g, ' ').trim()
    const reverseEn = reverseKhmerMap.get(trimmedCurr)
    originalTextNodeMap.set(node, reverseEn ?? currentVal)
  }

  const original = originalTextNodeMap.get(node) ?? currentVal

  if (lang === 'EN') {
    if (node.nodeValue !== original) {
      lastTranslatedTextNodeMap.set(node, original)
      node.nodeValue = original
    }
    return
  }

  const translated = translateToKhmer(original)
  lastTranslatedTextNodeMap.set(node, translated)
  if (node.nodeValue !== translated) {
    node.nodeValue = translated
  }
}

function processElementAttrs(el: Element, lang: LanguageCode): void {
  if (SKIP_TAGS.has(el.tagName)) return
  if (el.closest('[data-no-i18n="true"]')) return

  let origMap = originalAttrMap.get(el)
  let lastMap = lastTranslatedAttrMap.get(el)

  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr)
    if (!val || !val.trim()) continue

    if (!origMap) {
      origMap = new Map()
      originalAttrMap.set(el, origMap)
    }
    if (!lastMap) {
      lastMap = new Map()
      lastTranslatedAttrMap.set(el, lastMap)
    }

    const lastTranslated = lastMap.get(attr)
    if (lastTranslated === undefined || val !== lastTranslated) {
      const trimmedVal = val.replace(/\s+/g, ' ').trim()
      const reverseEn = reverseKhmerMap.get(trimmedVal)
      origMap.set(attr, reverseEn ?? val)
    }

    const original = origMap.get(attr) ?? val
    if (lang === 'EN') {
      if (val !== original) {
        lastMap.set(attr, original)
        el.setAttribute(attr, original)
      }
    } else {
      const translated = translateToKhmer(original)
      lastMap.set(attr, translated)
      if (val !== translated) {
        el.setAttribute(attr, translated)
      }
    }
  }
}

function walkAndTranslate(root: Node, lang: LanguageCode): void {
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root as Text, lang)
    return
  }

  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element
    if (SKIP_TAGS.has(el.tagName)) return
    processElementAttrs(el, lang)
  }

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  )

  let current: Node | null = walker.nextNode()
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      processTextNode(current as Text, lang)
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      processElementAttrs(current as Element, lang)
    }
    current = walker.nextNode()
  }
}

let isApplyingDomTranslation = false

export function applyDomTranslations(): void {
  if (typeof document === 'undefined') return
  const root = document.body ?? document.getElementById('app')
  if (!root) return

  isApplyingDomTranslation = true
  try {
    walkAndTranslate(root, activeLang.value)
    // Also translate document.title
    if (document.title) {
      const docWithOrig = document as unknown as { __origTitle?: string }
      if (!docWithOrig.__origTitle) {
        docWithOrig.__origTitle = document.title
      }
      const origTitle = docWithOrig.__origTitle ?? document.title
      document.title = activeLang.value === 'KH' ? translateToKhmer(origTitle) : origTitle
    }
  } finally {
    isApplyingDomTranslation = false
  }
}

export function installI18nDomTranslator(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  document.documentElement.lang = activeLang.value === 'KH' ? 'km' : 'en'

  const observer = new MutationObserver((mutations) => {
    if (isApplyingDomTranslation) return
    isApplyingDomTranslation = true
    try {
      const lang = activeLang.value
      for (const mutation of mutations) {
        if (mutation.type === 'characterData' && mutation.target.nodeType === Node.TEXT_NODE) {
          processTextNode(mutation.target as Text, lang)
        } else if (mutation.type === 'attributes' && mutation.target.nodeType === Node.ELEMENT_NODE) {
          processElementAttrs(mutation.target as Element, lang)
        } else if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            walkAndTranslate(node, lang)
          })
        }
      }
    } finally {
      isApplyingDomTranslation = false
    }
  })

  let isObserving = false

  const attachObserver = () => {
    if (isObserving) return
    const root = document.body ?? document.getElementById('app')
    if (!root) return
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRS],
    })
    isObserving = true
  }

  const detachObserver = () => {
    if (!isObserving) return
    observer.disconnect()
    isObserving = false
  }

  const syncDomForLanguage = async (lang: LanguageCode) => {
    if (lang === 'KH') {
      await ensureKhmerDictionaryLoaded()
      // Guard against rapid switch back to EN while chunks were loading
      if (activeLang.value !== 'KH') return
      applyDomTranslations()
      attachObserver()
    } else {
      detachObserver()
      applyDomTranslations()
    }
  }

  const startInitialSync = () => {
    // Skip initial DOM walk & observer completely when starting in English
    if (activeLang.value === 'KH') {
      void syncDomForLanguage('KH')
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startInitialSync, { once: true })
  } else {
    setTimeout(startInitialSync, 0)
  }

  watch(
    activeLang,
    (nextLang) => {
      void syncDomForLanguage(nextLang)
    },
    { flush: 'post' },
  )
}

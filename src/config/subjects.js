// Edit this file to change subjects per class.
// name = label printed on the diary; aliases = other words you may type in the homework text.
const s = (name, ...aliases) => ({ name, aliases })
const ENG = s('English', 'eng', 'انگریزی')
const URDU = s('Urdu', 'اردو')
const MATH = s('Maths', 'math', "Math's", 'mathematics', 'ریاضی')
const COMP = s('Computer', 'computer science', 'cs', 'کمپیوٹر')
const HT = s('Husne Tarbia', 'husn e tarbia', 'tarbia', 'حسن تربیت')
const SS = s('Social Studies', 'ss', 's.st', 'sst', 'معاشرتی علوم')
const ISL = s('Islamiat', 'islamiyat', 'islamiyaat', 'isl', 'islamic studies', 'اسلامیات')
const GK = s('General Knowledge', 'gk', 'جنرل نالج')
const NQ = s('Nazira Quran', 'nazra', 'nazra quran', 'quran', 'ناظرہ قرآن', 'ناظرہ')
const SCI = s('Science', 'general science', 'سائنس')
const PHY = s('Physics', 'phy', 'فزکس')
const CHEM = s('Chemistry', 'chem', 'کیمسٹری')
const BIO = s('Biology', 'bio', 'بائیولوجی')
const MQ = s('Mutala Quran', 'mutalia quran', 'mutaliya quran', 'مطالعہ قرآن', 'مطالعہ قران')

export const CLASS_SUBJECTS = {
  'Playgroup': [ENG, URDU, MATH, HT, ISL, GK, NQ],
  'Nursery': [ENG, URDU, MATH, HT, ISL, GK, NQ],
  'Prep': [ENG, URDU, MATH, COMP, HT, ISL, GK, NQ],
  '1st': [ENG, URDU, MATH, COMP, HT, ISL, GK, NQ],
  '2nd': [ENG, URDU, MATH, COMP, HT, ISL, GK, NQ],
  '3rd': [ENG, URDU, MATH, COMP, HT, SS, ISL, GK, NQ],
  '4th': [ENG, URDU, MATH, SCI, COMP, HT, SS, ISL, GK, NQ],
  '5th': [ENG, URDU, MATH, SCI, COMP, HT, SS, ISL, GK, NQ],
  '6th': [ENG, URDU, MATH, SCI, COMP, SS, ISL, GK, NQ],
  '7th': [ENG, URDU, MATH, SCI, COMP, SS, ISL, GK, NQ],
  '8th': [ENG, URDU, MATH, SCI, COMP, SS, ISL, GK, NQ],
  '9th': [ENG, URDU, MATH, PHY, CHEM, BIO, COMP, ISL, MQ],
  '10th': [ENG, URDU, MATH, PHY, CHEM, BIO, COMP, ISL, MQ],
  '11th': [ENG, URDU, MATH, PHY, CHEM, BIO, COMP, ISL],
  '12th': [ENG, URDU, MATH, PHY, CHEM, BIO, COMP, ISL],
}
export const CLASSES = Object.keys(CLASS_SUBJECTS)
export const SUBJECTS = [...new Set(Object.values(CLASS_SUBJECTS).flat())]
// Names starting with a digit are shown as 'Class 3rd'; others (PG, Nursery, Prep) are shown as-is.

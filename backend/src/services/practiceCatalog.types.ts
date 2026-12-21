export type PracticeCategory =
  | 'aptitude'
  | 'reasoning'
  | 'verbal'
  | 'core-cs'
  | 'fundamentals'
  | 'dsa'
  | 'sql'
  | 'patterns'
  | 'company'
  | 'challenges';

export type PracticeOption = {
  id: string;
  text: string;
};

export type PracticeDestination = {
  platform: string;
  url: string;
};

export type CompanyAssociation = {
  company: string;
  classification: string;
};

export type PracticeQuestion = {
  slug: string;
  title: string;
  category: PracticeCategory;
  sheet: string;
  topic: string;
  difficulty: string;
  type: string;
  mode?: 'INTERNAL' | 'EXTERNAL';
  practiceType?: 'numeric' | 'single_choice' | 'multiple_choice' | 'conceptual' | 'external_resource' | 'objective';
  content?: string;
  options?: PracticeOption[];
  answerKey?: string | string[];
  explanation?: string;
  referenceAnswer?: string;
  estimatedMinutes?: number;
  tags?: string[];
  destinations: PracticeDestination[];
  source?: string;
  active?: boolean;
  companyAssociations?: CompanyAssociation[];
};

export type PracticeCategoryDefinition = [
  PracticeCategory,
  string,
  string,
  string,
  string[],
];

export type NumericQuestionArgs = {
  category: Extract<PracticeCategory, 'aptitude'>;
  sheet: string;
  topic: string;
  title: string;
  content: string;
  answer: number;
  explanation?: string;
  difficulty?: string;
  minutes?: number;
  tags?: string[];
};

export type McqQuestionArgs = {
  category: Extract<PracticeCategory, 'reasoning' | 'verbal' | 'core-cs' | 'fundamentals'>;
  sheet: string;
  topic: string;
  title: string;
  content: string;
  choices: string[];
  correctIndex: number;
  explanation?: string;
  difficulty?: string;
  minutes?: number;
  tags?: string[];
};

import type {
  AcademicProgramItem,
  DegreeLevel,
  FacultyDirectoryItem,
  StudyMode,
} from '../types/admissions'
import { apiRequest } from './api'

export interface ApiFaculty {
  id: number
  slug: string
  name: string
  short_name: string
  description: string | null
  image: string | null
  is_active: boolean
  majors_count?: number
  majors?: ApiMajor[]
}

export interface ApiMajorCurriculumStage {
  stage: string
  focus: string
}

export interface ApiMajor {
  id: number
  faculty_id: number
  slug: string
  name: string
  degree_level: string
  study_mode: string
  duration: string | null
  degree_awarded: string | null
  summary: string | null
  introduction: string | null
  learning_objectives: string[] | null
  curriculum: ApiMajorCurriculumStage[] | null
  admission_requirements: string[] | null
  career_opportunities: string[] | null
  is_active: boolean
  faculty?: ApiFaculty | null
}

export interface ApiCollectionResponse<T> {
  message: string
  data: T[]
}

export interface ApiItemResponse<T> {
  message: string
  data: T
}

export interface MajorFilterParams {
  faculty_id?: string | number
  degree_level?: string
  study_mode?: string
  search?: string
}

export function fetchFacultiesApi(search?: string): Promise<ApiCollectionResponse<ApiFaculty>> {
  const params = new URLSearchParams()
  if (search?.trim()) params.set('search', search.trim())
  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<ApiCollectionResponse<ApiFaculty>>(`/faculties${query}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export function fetchFacultyByIdApi(id: number | string): Promise<ApiItemResponse<ApiFaculty>> {
  return apiRequest<ApiItemResponse<ApiFaculty>>(`/faculties/${id}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export function fetchMajorsApi(
  filters?: MajorFilterParams,
): Promise<ApiCollectionResponse<ApiMajor>> {
  const params = new URLSearchParams()
  if (filters?.faculty_id && filters.faculty_id !== 'ALL') {
    params.set('faculty_id', String(filters.faculty_id))
  }
  if (filters?.degree_level && filters.degree_level !== 'ALL') {
    params.set('degree_level', filters.degree_level)
  }
  if (filters?.study_mode && filters.study_mode !== 'ALL') {
    params.set('study_mode', filters.study_mode)
  }
  if (filters?.search?.trim()) {
    params.set('search', filters.search.trim())
  }

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<ApiCollectionResponse<ApiMajor>>(`/majors${query}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export function fetchMajorByIdApi(id: number | string): Promise<ApiItemResponse<ApiMajor>> {
  return apiRequest<ApiItemResponse<ApiMajor>>(`/majors/${id}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export function mapApiFacultyToDirectoryItem(faculty: ApiFaculty): FacultyDirectoryItem {
  const count = faculty.majors_count ?? faculty.majors?.length ?? 0
  return {
    id: faculty.slug || String(faculty.id),
    name: faculty.name,
    shortName: faculty.short_name,
    image: faculty.image || '/images/about/fac-science.png',
    programCountPlaceholder: `${count} ${count === 1 ? 'Program' : 'Programs'}`,
    description: faculty.description || '',
  }
}

export function mapApiMajorToProgramItem(major: ApiMajor): AcademicProgramItem {
  return {
    id: major.slug || String(major.id),
    name: major.name,
    facultyId: major.faculty?.slug || String(major.faculty_id),
    facultyName: major.faculty?.name || '',
    degreeLevel: major.degree_level as DegreeLevel,
    studyMode: major.study_mode as StudyMode,
    durationPlaceholder: major.duration || '4 Years',
    degreeAwardedPlaceholder: major.degree_awarded || major.degree_level,
    summary: major.summary || '',
    introduction: major.introduction || '',
    learningObjectives: major.learning_objectives ?? [],
    curriculumOverview: major.curriculum ?? [],
    admissionRequirements: major.admission_requirements ?? [],
    careerOpportunities: major.career_opportunities ?? [],
  }
}

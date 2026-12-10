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

export interface FacultyFilterParams {
  search?: string
  include_inactive?: boolean
}

export interface MajorFilterParams {
  faculty_id?: string | number
  degree_level?: string
  study_mode?: string
  search?: string
  include_inactive?: boolean
}

const facultiesCache = new Map<string, ApiCollectionResponse<ApiFaculty>>()
const majorsCache = new Map<string, ApiCollectionResponse<ApiMajor>>()

export async function fetchFacultiesApi(
  searchOrFilters?: string | FacultyFilterParams,
  forceRefresh = false,
): Promise<ApiCollectionResponse<ApiFaculty>> {
  const params = new URLSearchParams()
  if (typeof searchOrFilters === 'string') {
    if (searchOrFilters.trim()) params.set('search', searchOrFilters.trim())
  } else if (searchOrFilters) {
    if (searchOrFilters.search?.trim()) params.set('search', searchOrFilters.search.trim())
    if (searchOrFilters.include_inactive) params.set('include_inactive', '1')
  }
  const query = params.toString() ? `?${params.toString()}` : ''

  if (!forceRefresh && facultiesCache.has(query)) {
    return facultiesCache.get(query)!
  }

  const response = await apiRequest<ApiCollectionResponse<ApiFaculty>>(`/faculties${query}`, {
    method: 'GET',
    skipAuth: true,
  })
  facultiesCache.set(query, response)
  return response
}

export function fetchFacultyByIdApi(id: number | string): Promise<ApiItemResponse<ApiFaculty>> {
  return apiRequest<ApiItemResponse<ApiFaculty>>(`/faculties/${id}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export async function fetchMajorsApi(
  filters?: MajorFilterParams,
  forceRefresh = false,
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
  if (filters?.include_inactive) {
    params.set('include_inactive', '1')
  }

  const query = params.toString() ? `?${params.toString()}` : ''

  if (!forceRefresh && majorsCache.has(query)) {
    return majorsCache.get(query)!
  }

  const response = await apiRequest<ApiCollectionResponse<ApiMajor>>(`/majors${query}`, {
    method: 'GET',
    skipAuth: true,
  })
  majorsCache.set(query, response)
  return response
}

export function fetchMajorByIdApi(id: number | string): Promise<ApiItemResponse<ApiMajor>> {
  return apiRequest<ApiItemResponse<ApiMajor>>(`/majors/${id}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export function clearProgramCatalogCache(): void {
  facultiesCache.clear()
  majorsCache.clear()
}

export async function createFacultyApi(payload: {
  name: string
  short_name: string
  description?: string
  image?: string
}): Promise<ApiItemResponse<ApiFaculty>> {
  const res = await apiRequest<ApiItemResponse<ApiFaculty>>('/admin/faculties', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearProgramCatalogCache()
  return res
}

export async function updateFacultyApi(
  id: number,
  payload: {
    name?: string
    short_name?: string
    description?: string | null
    image?: string | null
    is_active?: boolean
  },
): Promise<ApiItemResponse<ApiFaculty>> {
  const res = await apiRequest<ApiItemResponse<ApiFaculty>>(`/admin/faculties/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
  clearProgramCatalogCache()
  return res
}

export async function deleteFacultyApi(id: number): Promise<{ message: string }> {
  const res = await apiRequest<{ message: string }>(`/admin/faculties/${id}`, {
    method: 'DELETE',
  })
  clearProgramCatalogCache()
  return res
}

export async function createMajorApi(payload: {
  faculty_id: number
  name: string
  degree_level: string
  study_mode: string
  duration?: string
  summary?: string
  is_active?: boolean
}): Promise<ApiItemResponse<ApiMajor>> {
  const res = await apiRequest<ApiItemResponse<ApiMajor>>('/admin/majors', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearProgramCatalogCache()
  return res
}

export async function updateMajorApi(
  id: number,
  payload: {
    faculty_id?: number
    name?: string
    degree_level?: string
    study_mode?: string
    duration?: string | null
    summary?: string | null
    is_active?: boolean
  },
): Promise<ApiItemResponse<ApiMajor>> {
  const res = await apiRequest<ApiItemResponse<ApiMajor>>(`/admin/majors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
  clearProgramCatalogCache()
  return res
}

export async function deleteMajorApi(id: number): Promise<{ message: string }> {
  const res = await apiRequest<{ message: string }>(`/admin/majors/${id}`, {
    method: 'DELETE',
  })
  clearProgramCatalogCache()
  return res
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

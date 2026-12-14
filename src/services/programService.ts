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
  is_active: boolean
  majors_count?: number
  majors?: ApiMajor[]
}

export interface ApiMajorCurriculumStage {
  stage: string
  focus: string
}

export const STUDY_MODE_OPTIONS = [
  'Morning',
  'Evening',
  'Night',
] as const

export interface ApiMajor {
  id: number
  faculty_id: number
  slug: string
  name: string
  degree_level: string
  study_modes: string[] | null
  admission_requirements: string[] | null
  is_active: boolean
  faculty?: ApiFaculty | null
}

export function getMajorStudyModes(major?: Pick<ApiMajor, 'study_modes'> | null): string[] {
  if (!major) return []
  const raw = Array.isArray(major.study_modes) ? major.study_modes : []

  const unique: string[] = []
  for (const mode of raw) {
    const trimmed = String(mode ?? '').trim()
    if (trimmed && !unique.includes(trimmed)) {
      unique.push(trimmed)
    }
  }
  return unique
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

const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000

interface TimedCacheEntry<T> {
  data: T
  expiresAt: number
}

const facultiesCache = new Map<string, TimedCacheEntry<ApiCollectionResponse<ApiFaculty>>>()
const majorsCache = new Map<string, TimedCacheEntry<ApiCollectionResponse<ApiMajor>>>()
const facultiesInFlight = new Map<string, Promise<ApiCollectionResponse<ApiFaculty>>>()
const majorsInFlight = new Map<string, Promise<ApiCollectionResponse<ApiMajor>>>()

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

  if (!forceRefresh) {
    const cached = facultiesCache.get(query)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data
    }
    const pending = facultiesInFlight.get(query)
    if (pending) {
      return pending
    }
  }

  const request = apiRequest<ApiCollectionResponse<ApiFaculty>>(`/faculties${query}`, {
    method: 'GET',
    skipAuth: true,
  })
    .then((response) => {
      facultiesCache.set(query, {
        data: response,
        expiresAt: Date.now() + CATALOG_CACHE_TTL_MS,
      })
      return response
    })
    .finally(() => {
      facultiesInFlight.delete(query)
    })

  facultiesInFlight.set(query, request)
  return request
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

  if (!forceRefresh) {
    const cached = majorsCache.get(query)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data
    }
    const pending = majorsInFlight.get(query)
    if (pending) {
      return pending
    }
  }

  const request = apiRequest<ApiCollectionResponse<ApiMajor>>(`/majors${query}`, {
    method: 'GET',
    skipAuth: true,
  })
    .then((response) => {
      majorsCache.set(query, {
        data: response,
        expiresAt: Date.now() + CATALOG_CACHE_TTL_MS,
      })
      return response
    })
    .finally(() => {
      majorsInFlight.delete(query)
    })

  majorsInFlight.set(query, request)
  return request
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
  facultiesInFlight.clear()
  majorsInFlight.clear()
}

export async function createFacultyApi(payload: {
  name: string
  short_name: string
  description?: string
  is_active?: boolean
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
  study_modes: string[]
  admission_requirements?: string[]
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
    study_modes?: string[]
    admission_requirements?: string[] | null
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
    image: '/images/about/fac-science.png',
    programCountPlaceholder: `${count} ${count === 1 ? 'Program' : 'Programs'}`,
    description: faculty.description || '',
  }
}

export function mapApiMajorToProgramItem(major: ApiMajor): AcademicProgramItem {
  const studyModes = getMajorStudyModes(major)
  return {
    id: major.slug || String(major.id),
    name: major.name,
    facultyId: major.faculty?.slug || String(major.faculty_id),
    facultyName: major.faculty?.name || '',
    degreeLevel: major.degree_level as DegreeLevel,
    studyMode: (studyModes[0] || 'Morning') as StudyMode,
    studyModes: studyModes as StudyMode[],
    durationPlaceholder: '4 Years',
    degreeAwardedPlaceholder: major.degree_level,
    summary: '',
    introduction: '',
    learningObjectives: [],
    curriculumOverview: [],
    admissionRequirements: major.admission_requirements ?? [],
    careerOpportunities: [],
  }
}

/** Places, areas and seats: public reads (src/places, src/areas, src/seats). */
import type {
  AreaQuery, AreaResponse, AvailableSeatPageResponse, AvailableSeatsQuery, PageResponse, PlaceDetailResponse,
  PlaceQuery, PlaceResponse, PlaceSeatQuery, SeatQuery, SeatAvailabilityResponse, SeatResponse,
} from '#shared/types/api'
import { request, seg } from './http'

export const placesApi = {
  /** GET /places: active places (`type`, `search`; sort by name or createdAt). */
  list: (q: PlaceQuery = {}) => request<PageResponse<PlaceResponse>>('GET', '/places', { query: q }),
  /** GET /places/:placeId: hours, closures from today, booking policy. 404 when inactive. */
  get: (placeId: string) => request<PlaceDetailResponse>('GET', `/places/${seg(placeId)}`),
  /** GET /places/:placeId/areas: active areas. */
  areas: (placeId: string, q: AreaQuery = {}) => request<PageResponse<AreaResponse>>('GET', `/places/${seg(placeId)}/areas`, { query: q }),
  /** GET /places/:placeId/seats */
  seats: (placeId: string, q: PlaceSeatQuery = {}) => request<PageResponse<SeatResponse>>('GET', `/places/${seg(placeId)}/seats`, { query: q }),
}

export const seatsApi = {
  /** GET /seats: all visible seats (`placeId`, `areaId`, `status`, `search`). */
  list: (q: SeatQuery = {}) => request<PageResponse<SeatResponse>>('GET', '/seats', { query: q }),
  /** GET /seats/:seatId */
  get: (seatId: string) => request<SeatResponse>('GET', `/seats/${seg(seatId)}`),
  /** GET /seats/available: ACTIVE seats free for the whole window; `placeOpen: false` when the place is closed in it. */
  available: (q: AvailableSeatsQuery) => request<AvailableSeatPageResponse>('GET', '/seats/available', { query: q }),
  /** GET /seats/:seatId/availability: busy ranges in the window (max 31 days). */
  availability: (seatId: string, startAt: string, endAt: string) =>
    request<SeatAvailabilityResponse>('GET', `/seats/${seg(seatId)}/availability`, { query: { startAt, endAt } }),
}

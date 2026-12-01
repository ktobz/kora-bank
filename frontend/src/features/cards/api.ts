import { api } from '../../lib/api'
import type { Card } from '../../types'

export function fetchCards(): Promise<{ cards: Card[] }> {
  return api.get<{ cards: Card[] }>('/cards')
}

export function createCard(payload: {
  accountId: string
  cardType: 'virtual' | 'physical'
  brand?: 'verve' | 'mastercard'
}): Promise<{ card: Card }> {
  return api.post<{ card: Card }>('/cards', payload)
}

export function freezeCard(cardId: string): Promise<{ card: Card }> {
  return api.post<{ card: Card }>(`/cards/${cardId}/freeze`)
}

export function unfreezeCard(cardId: string): Promise<{ card: Card }> {
  return api.post<{ card: Card }>(`/cards/${cardId}/unfreeze`)
}

export function updateCard(
  cardId: string,
  payload: { controls: Partial<Card['controls']>; spendLimitMinor?: number },
): Promise<{ card: Card }> {
  return api.patch<{ card: Card }>(`/cards/${cardId}`, payload)
}

export function replaceCard(cardId: string): Promise<{ card: Card; replacedCardId: string }> {
  return api.post<{ card: Card; replacedCardId: string }>(`/cards/${cardId}/replace`)
}

export function setTravelNotice(
  cardId: string,
  payload: { country: string; startsAt: string; endsAt: string },
): Promise<{ card: Card }> {
  return api.post<{ card: Card }>(`/cards/${cardId}/travel-notice`, payload)
}

export function simulateCharge(
  cardId: string,
  payload: { amountMinor: number; merchant: string; channel: 'online' | 'atm' | 'pos' },
): Promise<{ card: Card }> {
  return api.post<{ card: Card }>(`/cards/${cardId}/authorize`, payload)
}

import { apiRequest } from './client'
import type { LoginResponse } from './auth'

export type AuthenticatorSetup = {
  secret: string
  otpauth_uri: string
  qr_svg: string
  account: string
}

export type AuthenticatorStatus = {
  enabled: boolean
  encryption_ready: boolean
  recovery_left: number
  setup: AuthenticatorSetup | null
}

export type AuthenticatorUser = {
  ID: number
  firstname: string | null
  lastname: string | null
  username: string
}

export function verifyLoginMfa(ticket: string, code: string): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/login/mfa', {
    method: 'POST',
    body: { ticket, code },
  })
}

export function cancelLoginMfa(ticket: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/login/mfa/cancel', {
    method: 'POST',
    body: { ticket },
  })
}

export function getAuthenticatorStatus(): Promise<AuthenticatorStatus> {
  return apiRequest<AuthenticatorStatus>('/me/authenticator')
}

export function startAuthenticatorSetup(): Promise<AuthenticatorStatus> {
  return apiRequest<AuthenticatorStatus>('/me/authenticator/start', { method: 'POST' })
}

export function cancelAuthenticatorSetup(): Promise<AuthenticatorStatus> {
  return apiRequest<AuthenticatorStatus>('/me/authenticator/cancel', { method: 'POST' })
}

export function confirmAuthenticatorSetup(code: string): Promise<{
  message: string
  recovery_codes: string[]
  status: AuthenticatorStatus
}> {
  return apiRequest('/me/authenticator/confirm', {
    method: 'POST',
    body: { code },
  })
}

export function disableAuthenticator(password: string, code: string): Promise<{
  message: string
  status: AuthenticatorStatus
}> {
  return apiRequest('/me/authenticator/disable', {
    method: 'POST',
    body: { password, code },
  })
}

export function regenerateAuthenticatorRecovery(password: string, code: string): Promise<{
  message: string
  recovery_codes: string[]
  status: AuthenticatorStatus
}> {
  return apiRequest('/me/authenticator/recovery', {
    method: 'POST',
    body: { password, code },
  })
}

export function getAdminAuthenticatorUsers(): Promise<{ users: AuthenticatorUser[] }> {
  return apiRequest<{ users: AuthenticatorUser[] }>('/admin/authenticator')
}

export function resetAdminAuthenticator(userId: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/admin/authenticator/reset', {
    method: 'POST',
    body: { user_ID: userId },
  })
}

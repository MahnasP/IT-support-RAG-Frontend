export interface StarterPrompt {
  id: string
  category: string
  label: string
  prompt: string
}

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'mfa-new-phone',
    category: 'Identity & MFA',
    label: 'Enroll new MFA device',
    prompt:
      'I got a new phone — how do I enroll a new MFA authenticator and safely retire my old device?',
  },
  {
    id: 'outlook-password-loop',
    category: 'Email & M365',
    label: 'Outlook keeps prompting',
    prompt:
      'Outlook keeps prompting for my password after a password reset — what should I check first?',
  },
  {
    id: 'vpn-compliance',
    category: 'VPN & Network',
    label: 'VPN stuck connecting',
    prompt:
      'My corporate VPN is stuck on Connecting and shows a device compliance warning — how do I troubleshoot it?',
  },
  {
    id: 'onedrive-sync-paused',
    category: 'Cloud Storage',
    label: 'OneDrive sync paused',
    prompt:
      'My OneDrive sync is paused and I have local-only files — how do I resolve it without losing data?',
  },
  {
    id: 'bitlocker-recovery',
    category: 'Windows Endpoint',
    label: 'BitLocker recovery prompt',
    prompt:
      'My Windows 11 laptop is asking for a BitLocker recovery key after an update — what is the safe recovery process?',
  },
  {
    id: 'incident-vs-request',
    category: 'Service Desk',
    label: 'Incident vs service request',
    prompt:
      'Should I submit an incident or a service catalog request for a degraded application, and what sanitized details should I attach?',
  },
]

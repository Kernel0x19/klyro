import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

function getAccountDeletedEmailHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <title>Security Alert: Your Klyro account was deleted</title>
  <style>
    :root { color-scheme: light dark; }
    body { margin: 0; padding: 0; background-color: #F5F6FA; color: #14161C; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    table { border-collapse: separate; }
    @media (prefers-color-scheme: dark) {
      body, .email-bg { background-color: #000000 !important; }
      .email-card { background-color: #1A1A1A !important; border-color: #2E3148 !important; }
      .text-heading { color: #E8EAF0 !important; }
      .text-body { color: #8B8FA8 !important; }
      .alert-box { background-color: #1E1214 !important; border-color: #4A2328 !important; }
      .alert-text { color: #FCA5A5 !important; }
      .footer-text { color: #6C757D !important; }
    }
  </style>
</head>
<body class="email-bg" style="margin: 0; padding: 0; background-color: #F5F6FA; color: #14161C;">
  <table role="presentation" class="email-bg" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F5F6FA; min-height: 100vh;">
    <tr>
      <td align="center" style="padding: 40px 16px 50px 16px;">
        <table role="presentation" width="540" border="0" cellspacing="0" cellpadding="0" style="max-width: 540px; width: 100%; text-align: left;">
          <tr>
            <td style="padding-bottom: 24px;">
              <table role="presentation" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <img src="https://klyro.live/klyro-logo-new.png" alt="Klyro" width="34" height="34" style="display: block; width: 34px; height: 34px; border: 0;" />
                  </td>
                  <td style="padding-left: 10px; vertical-align: middle;">
                    <span class="text-heading" style="font-size: 22px; font-weight: 800; color: #14161C; letter-spacing: -0.4px;">Klyro</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="email-card" style="background-color: #FFFFFF; border: 1px solid #D9DCE6; border-radius: 12px; overflow: hidden; padding: 34px;">
              <h1 class="text-heading" style="margin: 0 0 12px 0; font-size: 22px; font-weight: 700; color: #14161C; line-height: 1.35;">
                Your Klyro account has been deleted
              </h1>
              <p class="text-body" style="font-size: 15px; line-height: 1.6; color: #5A5F73; margin: 0 0 20px 0;">
                This email confirms that your Klyro user account and all associated logic circuit projects, profiles, and active sessions have been permanently deleted as requested.
              </p>
              <div class="alert-box" style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 16px 18px; margin-bottom: 16px;">
                <p class="alert-text" style="margin: 0 0 6px 0; font-size: 13px; font-weight: 600; color: #DC2626;">
                  Did you not request this deletion?
                </p>
                <p class="text-body" style="margin: 0; font-size: 13px; line-height: 1.5; color: #5A5F73;">
                  If this deletion was unauthorized or performed by mistake, please contact our support immediately.
                </p>
              </div>
              <p class="footer-text" style="margin: 0; font-size: 13px; line-height: 1.5; color: #8A94A6;">
                Thank you for using Klyro. You are always welcome to create a new account in the future.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding-top: 24px; text-align: center;">
              <p class="footer-text" style="margin: 0; font-size: 12px; line-height: 1.5; color: #8A94A6;">
                © Klyro • The open-source lab bench for digital logic
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

async function removeAvatars(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string) {
  const { data: buckets, error } = await admin.storage.listBuckets()
  if (error) throw error
  if (!buckets?.some((bucket) => bucket.name === 'avatars')) return

  const avatars = admin.storage.from('avatars')
  const pageSize = 100
  const paths: string[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error: listError } = await avatars.list(userId, { limit: pageSize, offset, sortBy: { column: 'name', order: 'asc' } })
    if (listError) throw listError
    for (const file of data ?? []) paths.push(`${userId}/${file.name}`)
    if (!data || data.length < pageSize) break
  }
  for (let offset = 0; offset < paths.length; offset += pageSize) {
    const { error: removeError } = await avatars.remove(paths.slice(offset, offset + pageSize))
    if (removeError) throw removeError
  }
}

async function sendDeletionConfirmation(email: string | undefined) {
  if (!email || !process.env.RESEND_API_KEY) return
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || 'Klyro <onboarding@resend.dev>',
        to: [email],
        subject: 'Security Alert: Your Klyro account was deleted',
        html: getAccountDeletedEmailHtml(),
      }),
    })
    if (!response.ok) console.warn('Account deletion email failed:', response.status)
  } catch (error) {
    console.warn('Account deletion email failed:', error)
  }
}

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return NextResponse.json({ error: 'Sign in to delete your account.' }, { status: 401 })

    const admin = createAdminClient()
    if (!admin) return NextResponse.json({ error: 'Account deletion is unavailable. Please contact support.' }, { status: 503 })
    const { data: ready, error: preflightError } = await admin.rpc('klyro_delete_account', {
      target_user_id: user.id, check_only: true,
    })
    if (preflightError || !ready) {
      console.error('Account deletion preflight failed:', preflightError)
      return NextResponse.json({ error: 'Account deletion is unavailable. Please contact support.' }, { status: 503 })
    }

    await removeAvatars(admin, user.id)
    const { data: deleted, error } = await admin.rpc('klyro_delete_account', { target_user_id: user.id })
    if (error || !deleted) {
      console.error('Account deletion transaction failed:', error)
      return NextResponse.json({ error: 'Could not delete your account. Please try again.' }, { status: 500 })
    }

    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch (error) {
      console.warn('Could not clear the account session:', error)
    }
    await sendDeletionConfirmation(user.email)
    return NextResponse.json({ success: true, message: 'Account successfully deleted.' })
  } catch (error) {
    console.error('Account deletion failed:', error)
    return NextResponse.json({ error: 'Could not delete your account. Please try again.' }, { status: 500 })
  }
}

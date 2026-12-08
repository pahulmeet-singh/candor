import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { user as asha } from '@/test/fakeApi';
import { renderApp } from '@/test/renderApp';

describe('Continue with Google', () => {
  it('is a link on the sign-in page that starts the server-side Google flow', async () => {
    renderApp('/login', { signedIn: false });
    const google = await screen.findByRole('link', { name: 'Continue with Google' });
    expect(google).toHaveAttribute('href', '/api/auth/google?next=%2F');
  });

  it('shows why a Google attempt failed when the server sends the browser back with ?error=', async () => {
    renderApp('/login?error=google_exists', { signedIn: false });
    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists. Sign in with your email and password.');
  });

  it('ignores unknown error codes instead of echoing them onto the page', async () => {
    renderApp('/login?error=<script>', { signedIn: false });
    await screen.findByRole('link', { name: 'Continue with Google' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gives Google-only accounts a read-only email and no password form on the profile page', async () => {
    renderApp('/profile', { me: { ...asha, hasPassword: false, google: true } });
    expect(await screen.findByLabelText('Email')).toHaveAttribute('readonly');
    expect(screen.getByText(/You sign in with your Google account/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change password' })).not.toBeInTheDocument();
  });
});

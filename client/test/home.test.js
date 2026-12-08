import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from './renderApp';

describe('Home page', () => {
  it('is what signed-out visitors see at "/", with sign-up and sign-in links', async () => {
    const { router } = renderApp('/', { signedIn: false });
    expect(await screen.findByRole('heading', { level: 1, name: 'Practise the interview before it counts.' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getAllByRole('link', { name: 'Create account' })[0]).toHaveAttribute('href', '/register');
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/login');
    expect(screen.getByRole('heading', { name: 'One session, start to finish' })).toBeInTheDocument();
    expect(screen.queryByText(/₹/)).not.toBeInTheDocument();
  });

  it('leads to the sign-up page', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/', { signedIn: false });
    await user.click((await screen.findAllByRole('link', { name: 'Create account' }))[0]);
    expect(await screen.findByRole('heading', { name: /Create (your|an) account/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/register');
  });

  it('is skipped for signed-in users, who get their dashboard at "/"', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Hello, Asha' })).toBeInTheDocument();
    expect(screen.queryByText('Practise the interview before it counts.')).not.toBeInTheDocument();
  });

  it('still sends signed-out visitors on other private pages to /login', async () => {
    const { router } = renderApp('/book', { signedIn: false });
    expect(await screen.findByRole('heading', { name: /Welcome back|Sign in/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});

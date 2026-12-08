import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { httpError, user as asha } from '@/test/fakeApi';
import { renderApp } from '@/test/renderApp';

describe('profile page', () => {
  it('is reachable from the sidebar and saves new details, updating the sidebar name', async () => {
    const user = userEvent.setup();
    const { fake, router } = renderApp('/', {
      handlers: { 'PATCH /auth/me': (config) => ({ user: { ...asha, ...JSON.parse(config.data) } }) },
    });
    await user.click(await screen.findByRole('link', { name: 'Profile' }));
    const name = await screen.findByLabelText('Full name');
    expect(router.state.location.pathname).toBe('/profile');
    expect(name).toHaveValue('Asha Verma');
    await user.clear(name);
    await user.type(name, 'Asha K Verma');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Profile updated')).toBeInTheDocument();
    expect(fake.bodies['PATCH /auth/me']).toEqual({ name: 'Asha K Verma', email: asha.email, targetRole: 'Frontend developer' });
    expect(within(screen.getByRole('complementary')).getByText('Asha K Verma')).toBeInTheDocument();
  });

  it('asks for the current password only when the email changes', async () => {
    const user = userEvent.setup();
    const { fake } = renderApp('/profile', {
      handlers: { 'PATCH /auth/me': (config) => ({ user: { ...asha, email: JSON.parse(config.data).email } }) },
    });
    const email = await screen.findByLabelText('Email');
    expect(screen.queryByLabelText('Current password', { selector: '#profileCurrentPassword' })).not.toBeInTheDocument();

    await user.clear(email);
    await user.type(email, 'asha.new@example.com');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Enter your current password to change your email.')).toBeInTheDocument();
    expect(fake.calls).not.toContain('PATCH /auth/me');

    await user.type(document.getElementById('profileCurrentPassword'), 'Passw0rd1');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Profile updated')).toBeInTheDocument();
    expect(fake.bodies['PATCH /auth/me']).toMatchObject({ email: 'asha.new@example.com', currentPassword: 'Passw0rd1' });
  });

  it('changes the password and shows the server error for a wrong current password', async () => {
    const user = userEvent.setup();
    const { fake } = renderApp('/profile', {
      handlers: {
        'PUT /auth/password': (config) => {
          if (JSON.parse(config.data).currentPassword !== 'Passw0rd1') {
            const error = httpError(422, 'Please check the highlighted fields.', config);
            error.response.data.error.fieldErrors = { currentPassword: 'That password is not correct.' };
            throw error;
          }
          return null;
        },
      },
    });
    const fill = async (current) => {
      await user.clear(await screen.findByLabelText('Current password', { selector: '#currentPassword' }));
      await user.type(screen.getByLabelText('Current password', { selector: '#currentPassword' }), current);
      await user.clear(screen.getByLabelText('New password'));
      await user.type(screen.getByLabelText('New password'), 'NewPassw0rd');
      await user.clear(screen.getByLabelText('Confirm new password'));
      await user.type(screen.getByLabelText('Confirm new password'), 'NewPassw0rd');
      await user.click(screen.getByRole('button', { name: 'Change password' }));
    };

    await fill('wrong-pass1');
    expect(await screen.findByText('That password is not correct.')).toBeInTheDocument();

    await fill('Passw0rd1');
    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(fake.bodies['PUT /auth/password']).toEqual({ currentPassword: 'Passw0rd1', newPassword: 'NewPassw0rd' });
  });
});

describe('profile picture', () => {
  it('picks a preset avatar and shows it in the sidebar', async () => {
    const user = userEvent.setup();
    const { fake } = renderApp('/profile', {
      handlers: { 'PUT /auth/me/avatar': (config) => ({ user: { ...asha, avatar: { type: 'preset', id: JSON.parse(config.data).preset } } }) },
    });
    const mint = await screen.findByRole('radio', { name: 'Mint avatar' });
    expect(mint).toHaveAttribute('aria-checked', 'false');
    await user.click(mint);

    expect(await screen.findByText('Profile picture updated')).toBeInTheDocument();
    expect(fake.bodies['PUT /auth/me/avatar']).toEqual({ preset: 'mint' });
    expect(screen.getByRole('radio', { name: 'Mint avatar' })).toHaveAttribute('aria-checked', 'true');
    // the sidebar's profile link now draws the avatar instead of the initials
    const sidebarProfile = within(screen.getByRole('complementary')).getByRole('link', { name: 'Your profile' });
    expect(within(sidebarProfile).queryByText('AV')).not.toBeInTheDocument();
    expect(sidebarProfile.querySelector('svg')).not.toBeNull();
  });

  it('removes the picture and falls back to initials', async () => {
    const user = userEvent.setup();
    renderApp('/profile', {
      me: { ...asha, avatar: { type: 'preset', id: 'sky' } },
      handlers: { 'DELETE /auth/me/avatar': () => ({ user: { ...asha, avatar: null } }) },
    });
    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('Profile picture removed')).toBeInTheDocument();
    expect(within(screen.getByRole('complementary')).getByText('AV')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('refuses a file that is not an image before uploading anything', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { fake } = renderApp('/profile');
    await user.upload(await screen.findByLabelText('Choose a photo to upload'), new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(await screen.findByText('Use a JPG, PNG or WebP image.')).toBeInTheDocument();
    expect(fake.calls).not.toContain('POST /auth/me/avatar');
  });
});

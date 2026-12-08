import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/renderApp';

// jsdom has no camera: give it a fake one whose tracks we can watch being switched off.
function fakeCamera({ fail = false } = {}) {
  const track = { stop: vi.fn(), addEventListener: vi.fn() };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const getUserMedia = vi.fn(async () => {
    if (fail) throw new DOMException('Permission denied', 'NotAllowedError');
    return stream;
  });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  return { getUserMedia, track };
}

afterEach(() => {
  delete navigator.mediaDevices;
});

describe('proctored session', () => {
  it('shows the observation banner and a live camera preview, video only, and turns the camera off when the session closes', async () => {
    const { getUserMedia, track } = fakeCamera();
    const { router } = renderApp('/interviews/i2/session');

    expect(await screen.findByText('Your screen is being observed')).toBeInTheDocument();
    expect(await screen.findByText('Proctoring camera on')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Proctoring camera' })).toBeInTheDocument();
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false, video: expect.any(Object) }));

    await router.navigate('/');
    await waitFor(() => expect(track.stop).toHaveBeenCalled());
  });

  it('explains a blocked camera and lets the user try again', async () => {
    const user = userEvent.setup();
    const { getUserMedia } = fakeCamera({ fail: true });
    renderApp('/interviews/i2/session');

    expect(await screen.findByText(/Camera access is blocked/)).toBeInTheDocument();
    expect(screen.getByText('Proctoring camera off')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('can be minimised to a small pill and brought back', async () => {
    const user = userEvent.setup();
    fakeCamera();
    renderApp('/interviews/i2/session');
    await user.click(await screen.findByRole('button', { name: 'Minimise camera preview' }));
    await user.click(screen.getByRole('button', { name: 'Show camera preview' }));
    expect(screen.getByRole('complementary', { name: 'Proctoring camera' })).toBeInTheDocument();
  });
});

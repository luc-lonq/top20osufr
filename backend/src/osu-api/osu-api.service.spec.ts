import { OsuApiService, OsuRateLimitedError } from './osu-api.service';

function jsonResponse(body: unknown, status = 200, headers = {}): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

const tokenBody = { access_token: 'token', expires_in: 86400, token_type: 'x' };

describe('OsuApiService', () => {
  let service: OsuApiService;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    process.env.OSU_CLIENT_ID = '1';
    process.env.OSU_CLIENT_SECRET = 'secret';
    service = new OsuApiService();
    fetchMock = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchMock.mockRestore();
  });

  it('shares one token request between concurrent callers', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse(tokenBody)),
    );
    const tokens = await Promise.all([
      service.getToken(),
      service.getToken(),
      service.getToken(),
    ]);
    expect(tokens).toEqual(['token', 'token', 'token']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a rate-limited request after Retry-After', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(tokenBody))
      .mockResolvedValueOnce(jsonResponse({}, 429, { 'retry-after': '0.01' }))
      .mockResolvedValueOnce(jsonResponse([{ id: 1 }]));
    const scores = await service.getUserScores(1, 'best');
    expect(scores).toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('fails every request without calling osu! during a long rate limit', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(tokenBody))
      .mockResolvedValueOnce(jsonResponse({}, 429, { 'retry-after': '1800' }));
    await expect(service.getUserScores(1, 'best')).rejects.toThrow(
      OsuRateLimitedError,
    );
    await expect(service.getUser(2)).rejects.toThrow(OsuRateLimitedError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('spaces requests out once the burst is spent', async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementation((url: string) =>
        Promise.resolve(
          jsonResponse(String(url).includes('oauth') ? tokenBody : []),
        ),
      );
      const requests = Array.from({ length: 12 }, (_, i) =>
        service.getUserScores(i, 'best'),
      );
      await jest.advanceTimersByTimeAsync(0);
      // Burst of 10: the token and 9 requests.
      expect(fetchMock).toHaveBeenCalledTimes(10);
      await jest.advanceTimersByTimeAsync(1000);
      expect(fetchMock).toHaveBeenCalledTimes(11);
      await jest.advanceTimersByTimeAsync(2000);
      await Promise.all(requests);
      expect(fetchMock).toHaveBeenCalledTimes(13);
    } finally {
      jest.useRealTimers();
    }
  });
});

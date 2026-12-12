import type { Repository } from 'typeorm';
import type { OsuApiRequest } from './osu-api-request.entity';
import {
  MAX_BURST,
  OsuApiService,
  OsuRateLimitedError,
  REQUEST_INTERVAL_MS,
} from './osu-api.service';

function jsonResponse(body: unknown, status = 200, headers = {}): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

const tokenBody = { access_token: 'token', expires_in: 86400, token_type: 'x' };

describe('OsuApiService', () => {
  let service: OsuApiService;
  let fetchMock: jest.SpyInstance;
  let saveRequest: jest.Mock;

  beforeEach(() => {
    process.env.OSU_CLIENT_ID = '1';
    process.env.OSU_CLIENT_SECRET = 'secret';
    saveRequest = jest.fn().mockResolvedValue({});
    service = new OsuApiService({
      insert: saveRequest,
    } as unknown as Repository<OsuApiRequest>);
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
    // Every request saved, the retry too.
    const scoresPath = '/api/v2/users/1/scores/best?mode=osu&limit=100';
    expect(saveRequest.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      { priority: 'auth', method: 'POST', path: '/oauth/token', status: 200 },
      { priority: 'plays', method: 'GET', path: scoresPath, status: 429 },
      { priority: 'plays', method: 'GET', path: scoresPath, status: 200 },
    ]);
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

  it('lets logins through during a long rate limit', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(tokenBody))
      .mockResolvedValueOnce(jsonResponse({}, 429, { 'retry-after': '1800' }))
      .mockResolvedValueOnce(jsonResponse(tokenBody))
      .mockResolvedValueOnce(jsonResponse({ id: 1 }));
    await expect(service.getUserScores(1, 'best')).rejects.toThrow(
      OsuRateLimitedError,
    );
    const userToken = await service.exchangeCode('code', 'http://x');
    expect(await service.getMe(userToken)).toEqual({ id: 1 });
  });

  it('spaces requests out once the burst is spent', async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementation((url: string) =>
        Promise.resolve(
          jsonResponse(String(url).includes('oauth') ? tokenBody : []),
        ),
      );
      const requests = Array.from({ length: MAX_BURST + 2 }, (_, i) =>
        service.getUserScores(i, 'best'),
      );
      await jest.advanceTimersByTimeAsync(0);
      // The whole burst: the token and MAX_BURST - 1 requests.
      expect(fetchMock).toHaveBeenCalledTimes(MAX_BURST);
      await jest.advanceTimersByTimeAsync(REQUEST_INTERVAL_MS);
      expect(fetchMock).toHaveBeenCalledTimes(MAX_BURST + 1);
      await jest.advanceTimersByTimeAsync(2 * REQUEST_INTERVAL_MS);
      await Promise.all(requests);
      expect(fetchMock).toHaveBeenCalledTimes(MAX_BURST + 3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('sends players, then plays, then star ratings', async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementation((url: string) =>
        Promise.resolve(
          jsonResponse(
            String(url).includes('oauth')
              ? tokenBody
              : String(url).includes('attributes')
                ? { attributes: { star_rating: 1, max_combo: 1 } }
                : String(url).includes('scores')
                  ? []
                  : { id: 1 },
          ),
        ),
      );
      await service.getToken();
      // Spend the burst so the next requests wait in the queues.
      await Promise.all(
        Array.from({ length: MAX_BURST - 1 }, () => service.getUser(1)),
      );
      fetchMock.mockClear();
      const requests = [
        service.getBeatmapAttributes(1, []),
        service.getUserScores(1, 'best'),
        service.getUser(2),
      ];
      await jest.advanceTimersByTimeAsync(3 * REQUEST_INTERVAL_MS);
      await Promise.all(requests);
      const order = fetchMock.mock.calls.map(([url]) => String(url));
      expect(order[0]).toContain('/users/2/osu');
      expect(order[1]).toContain('/scores/best');
      expect(order[2]).toContain('/attributes');
    } finally {
      jest.useRealTimers();
    }
  });
});

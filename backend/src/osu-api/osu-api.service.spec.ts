import { OsuApiService } from './osu-api.service';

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
});

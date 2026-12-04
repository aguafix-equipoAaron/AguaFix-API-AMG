import request from 'supertest';

// Inicia Nest antes de ejecutar esta suite para probar la misma API que usa el front.
const api = request(process.env.E2E_BASE_URL ?? 'http://localhost:3000');

describe('AguaFix HTTP', () => {
  it('muestra el estado y la versión en la raíz', async () => {
    const { body } = await api.get('/').expect(200);
    expect(body).toEqual({
      name: 'AguaFix API',
      status: 'ok',
      version: expect.stringMatching(/^\d+\.\d+\.\d+$/),
    });
  });

  it('mantiene los reportes bajo /api', async () => {
    const { body } = await api.get('/api/reports').expect(200);
    expect(Array.isArray(body)).toBe(true);
    await api.get('/reports').expect(404);
  });

  it('permite la petición previa del navegador para resolver un reporte', async () => {
    await api
      .options('/api/reports/1/resolve')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'PATCH')
      .expect(204)
      .expect('Access-Control-Allow-Origin', '*')
      .expect('Access-Control-Allow-Methods', /PATCH/);
  });
});

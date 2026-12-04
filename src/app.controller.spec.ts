import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('returns the API name, status and version', () => {
      expect(appController.getStatus()).toEqual({
        name: 'AguaFix API',
        status: 'ok',
        version: expect.stringMatching(/^\d+\.\d+\.\d+$/),
      });
    });
  });
});

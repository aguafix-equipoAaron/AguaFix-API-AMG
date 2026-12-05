import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getStatus() {
    return { name: 'AguaFix API', status: 'ok', version: '1.1.0' };
  }
}

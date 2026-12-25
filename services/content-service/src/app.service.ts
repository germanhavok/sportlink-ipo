import { Injectable } from "@nestjs/common";

@Injectable()
export class AppService {
  getHello(): string {
    return "content-service is running (TypeScript 7 + NestJS)";
  }
}

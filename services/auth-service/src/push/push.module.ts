import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { loadPushConfig } from "../config/push.config";
import { createPushSender } from "./create-push-sender";
import { PUSH_PORT, PushDispatcher } from "./push-dispatcher";
import { PUSH_SENDER, PushSender } from "./push-sender";
import { PushTokensController } from "./push-tokens.controller";
import { PushTokensService } from "./push-tokens.service";

/**
 * Пуш-уведомления через FCM: API токена сессии и порт рассылки для
 * уведомлений. Без файла `firebase-service-account.json` рассылка отключена.
 */
@Module({
  imports: [AuthModule],
  controllers: [PushTokensController],
  providers: [
    PushTokensService,
    PushDispatcher,
    { provide: PUSH_PORT, useExisting: PushDispatcher },
    {
      provide: PUSH_SENDER,
      useFactory: (): PushSender => createPushSender(loadPushConfig()),
    },
  ],
  exports: [PUSH_PORT],
})
export class PushModule {}

import { NotificationType } from "../notifications/notification.entity";
import { TransactionalRepositories } from "../persistence/transaction-runner";
import { UserRole } from "../users/user-role.enum";
import { Organization } from "./organization.entity";

/** Сохраняет уведомление о заявке каждому администратору в транзакции изменения организации. */
export async function notifyOrganizationApplication(
  repositories: TransactionalRepositories,
  organization: Pick<Organization, "id" | "name">,
  createdAt: Date,
): Promise<void> {
  const limit = 100;
  let pageCount = 1;
  for (let page = 1; page <= pageCount; page += 1) {
    const admins = await repositories.users.list({
      role: UserRole.Admin,
      page,
      limit,
    });
    if (page === 1) pageCount = Math.ceil(admins.total / limit);
    if (admins.items.length === 0) break;
    await repositories.notifications.createMany(
      admins.items.map((admin) => ({
        userId: admin.id,
        type: NotificationType.ApplicationReceived,
        title: "Заявка организации на модерацию",
        body: `Организация «${organization.name}» подала заявку. Проверьте заявку в панели администратора, раздел „Организации“`,
        link: null,
        payload: { organizationId: organization.id },
        createdAt,
      })),
    );
  }
}

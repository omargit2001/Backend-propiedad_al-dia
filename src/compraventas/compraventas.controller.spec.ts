import type { UsuarioAutenticado } from "../auth/interfaces/usuario-autenticado.interface.js";
import { CompraventasController } from "./compraventas.controller.js";
import { CompraventasService } from "./compraventas.service.js";

describe("CompraventasController", () => {
  const service = {
    listar: jest.fn(),
    obtener: jest.fn(),
  };
  const controller = new CompraventasController(
    service as unknown as CompraventasService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("uses the global-read permission rather than the ADMIN role name", async () => {
    const adminWithoutGlobalRead: UsuarioAutenticado = {
      sub: 7,
      email: "admin@example.com",
      roles: ["ADMIN"],
      permissions: ["compraventas:leer"],
    };

    await controller.listar(adminWithoutGlobalRead);

    expect(service.listar).toHaveBeenCalledWith(7, false);
  });

  it("allows a user with compraventas:leer_todos to read globally", async () => {
    const userWithGlobalRead: UsuarioAutenticado = {
      sub: 8,
      email: "gestor@example.com",
      roles: ["GESTOR"],
      permissions: ["compraventas:leer", "compraventas:leer_todos"],
    };

    await controller.listar(userWithGlobalRead);
    await controller.obtener(12, userWithGlobalRead);

    expect(service.listar).toHaveBeenCalledWith(8, true);
    expect(service.obtener).toHaveBeenCalledWith(12, 8, true);
  });
});

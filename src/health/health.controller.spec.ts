import { Test, TestingModule } from "@nestjs/testing";
import { HealthController } from "./health.controller";
import { PrismaService } from "../prisma/prisma.service";

describe("HealthController", () => {
  let controller: HealthController;
  const prismaMock = { $queryRaw: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: prismaMock }],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it("returns ok when the database responds", async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);

    await expect(controller.check()).resolves.toEqual({
      status: "ok",
      timestamp: expect.any(String),
    });
    expect(prismaMock.$queryRaw).toHaveBeenCalled();
  });

  it("propagates database failures", async () => {
    prismaMock.$queryRaw.mockRejectedValue(new Error("db down"));

    await expect(controller.check()).rejects.toThrow("db down");
  });
});

import type { NextFunction, Request, Response } from "express";

export function createMockRequest(overrides: Partial<Request> = {}): Request {
  return { headers: {}, params: {}, body: {}, ...overrides } as Request;
}

export function createMockResponse() {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
}

export function asResponse(res: ReturnType<typeof createMockResponse>) {
  return res as unknown as Response;
}

export function createMockNext() {
  return jest.fn() as jest.MockedFunction<NextFunction>;
}

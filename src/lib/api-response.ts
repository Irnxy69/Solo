import { NextResponse } from 'next/server'

interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: string
  requestId?: string
}

export function successResponse<T>(
  data: T, 
  message?: string, 
  status: number = 200
): NextResponse {
  const response: ApiResponse<T> = {
    success: true,
    data,
    message,
    requestId: generateRequestId()
  }
  
  return NextResponse.json(response, { status })
}

export function errorResponse(
  error: string, 
  status: number = 400
): NextResponse {
  const response: ApiResponse = {
    success: false,
    error,
    requestId: generateRequestId()
  }
  
  return NextResponse.json(response, { status })
}

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

// 兼容现有API格式的响应函数
export function legacySuccessResponse<T>(
  data: T,
  message?: string,
  status: number = 200
): NextResponse {
  return NextResponse.json({ message, ...data }, { status })
}

export function legacyErrorResponse(
  error: string,
  status: number = 400
): NextResponse {
  return NextResponse.json({ error }, { status })
}
// @vitest-environment node
import http from 'node:http'
import {
  createTestHttpServer,
  type TestHttpServer,
} from '@epic-web/test-server/http'
import { HttpRequestInterceptor } from '#/src/interceptors/http'
import { toWebResponse } from '#/test/helpers'

let httpServer: TestHttpServer

const interceptor = new HttpRequestInterceptor()

beforeAll(async () => {
  interceptor.apply()
  httpServer = await createTestHttpServer({
    defineRoutes(router) {
      router.get('/resource', (ctx) => {
        ctx.header('content-length', '5')
        return ctx.body('hello')
      })
    },
  })
})

afterEach(() => {
  interceptor.removeAllListeners()
})

afterAll(async () => {
  interceptor.dispose()
  await httpServer.close()
})

it('does not expose a response body for a passed-through HEAD response', async () => {
  const intercepted = Promise.withResolvers<Response>()

  interceptor.on('response', ({ request, response }) => {
    if (request.method === 'HEAD') {
      intercepted.resolve(response)
    }
  })

  const request = http
    .request(httpServer.http.url('/resource'), { method: 'HEAD' })
    .end()
  const [clientResponse] = await toWebResponse(request)
  const response = await intercepted.promise

  expect(response.body).toBeNull()
  await expect(response.text()).resolves.toBe('')
  await expect(clientResponse.text()).resolves.toBe('')
})

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Cache danh sách

Đặt `REDIS_URL` để bật cache dùng chung. Nếu chạy Redis bằng Docker Compose, dùng
`docker compose up -d redis` và đặt `REDIS_URL=redis://127.0.0.1:6379` trong `.env`
khi `REDIS_PORT=6379`. Dùng Redis hoặc cơ sở dữ liệu Redis riêng cho mỗi môi trường.

Cache lưu trang 1 với 20 mục của `/categories`, `/channels` và `/vod` trong tối đa
60 giây. Truy vấn có bộ lọc hoặc tìm kiếm đi thẳng đến PostgreSQL. Danh sách kênh
và VOD chỉ được cache cho người xem. API xóa khóa liên quan sau khi ghi PostgreSQL
thành công. Lượt đọc tiếp theo sẽ nạp lại cache.

Nếu `REDIS_URL` chưa được đặt hoặc Redis không truy cập được, API đọc PostgreSQL.
Với danh mục, kênh và VOD, nếu xóa cache thất bại sau khi ghi dữ liệu, bản cache
cũ có thể vẫn được đọc đến khi hết hạn. Thay đổi trực tiếp qua SQL hoặc seed cho
ba danh sách này cũng dựa vào TTL.

### Cache lịch phát sóng EPG

`GET /epg-schedules` cache trang 1 với 20 mục cho người xem, với khoảng từ 00:00
đến 00:00 hôm sau theo giờ Việt Nam (`UTC+07:00`). Truy vấn có `channelId` và truy
vấn tất cả kênh dùng khóa riêng. Mỗi khóa hết hạn sau 60 giây.

Chạy `npx prisma migrate deploy` trước khi chạy phiên bản API này. PostgreSQL
đổi phiên bản cache trong cùng giao dịch với thay đổi lịch hoặc trạng thái phát
của kênh. Mỗi lượt tra cache EPG đọc phiên bản đã commit trước khi truy cập Redis,
nên lượt đọc bắt đầu sau khi ẩn kênh thành công sẽ không dùng lịch cũ. Các bản cũ
tự hết hạn trong Redis.

Để chạy kiểm thử EPG với Redis, đặt `EPG_TEST_DATABASE_URL` sau khi migrate cơ sở
dữ liệu kiểm thử và trỏ `EPG_TEST_REDIS_URL` đến Redis dành riêng cho kiểm thử.

## Swagger

Set `APP_ENV=local` in your local `.env` or `APP_ENV=dev` in the development
deployment, then start the API. Swagger is disabled for unset values and
all other environments, including staging and production.

- Swagger UI is at [`/docs`](http://localhost:3000/docs).
- The OpenAPI JSON document is at [`/docs-json`](http://localhost:3000/docs-json).

To try an authenticated endpoint, call `POST /auth/login` in Swagger UI,
then paste the returned `accessToken` into **Authorize**. VOD writes require
an ADMIN account.

## Authentication

Set distinct `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values of at least 32
bytes in the environment or the local `.env`. Token lifetimes default to 900
and 604800 seconds and can be set with `JWT_ACCESS_TTL_SECONDS` and
`JWT_REFRESH_TTL_SECONDS`.

Run `npx prisma migrate deploy` against the configured database and
`npx prisma generate` before building. To create the first administrator,
set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_FULL_NAME` in the command
environment, then run `npm run build` and `npm run auth:create-admin`.
The command requires a new email address.

| Endpoint | Request |
| --- | --- |
| `POST /auth/register` | JSON with `email`, `password` and `fullName` |
| `POST /auth/login` | JSON with `email` and `password` |
| `POST /auth/refresh` | JSON with the current `refreshToken` |
| `POST /auth/logout` | JSON with the current `refreshToken` |
| `GET /auth/me` | `Authorization: Bearer <accessToken>` |

Login and refresh return `accessToken` and `refreshToken`. Store the new
refresh token after each successful refresh. Logging in again replaces the
previous refresh token, and logging out revokes it. An issued access token
remains valid until it expires as long as the account is active.

## Sample data

After migrating a local database, run `npm run db:seed`. It creates users,
categories, channels, VOD content, EPG schedules for yesterday through two
days from now, and watchlists. Running it again adds only missing rows and
keeps rows you have edited. It refuses to run unless `APP_ENV` and
`NODE_ENV` are unset or one of `local`, `dev`, `development`, `test`.

Every seeded account uses the password in `SEED_USER_PASSWORD`, or
`Password@123` when it is unset:

| Email | Role |
| --- | --- |
| `seed.admin@example.com`, `seed.editor@example.com` | ADMIN |
| `seed.an@example.com`, `seed.binh@example.com`, `seed.chi@example.com` | USER |
| `seed.locked@example.com` | USER, deactivated |

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Bảo mật HTTP

Cấu hình mẫu cho môi trường phát triển trong `.env`:

```dotenv
REDIS_URL=redis://127.0.0.1:6379
CORS_ORIGINS=http://localhost:5173
TRUST_PROXY_CIDRS=
RATE_LIMIT_PER_MINUTE=120
RATE_LIMIT_AUTH_PER_MINUTE=5
```

Helmet được bật trước CORS và Swagger. Trên production, đặt `CORS_ORIGINS` bằng danh sách origin frontend HTTP(S) phân cách bởi dấu phẩy, gồm cả cổng nếu dùng cổng riêng. Để trống khi chỉ cần truy cập cùng origin hoặc từ client native. Frontend gửi Bearer token qua `Authorization` và có thể đọc `Retry-After`.

Mặc định Express dùng IP kết nối trực tiếp. Nếu chạy sau reverse proxy, điền IP/CIDR của các proxy tin cậy vào `TRUST_PROXY_CIDRS` và cấu hình proxy biên ghi lại IP nguồn. Dùng cùng `APP_ENV` và Redis cho các instance thuộc cùng môi trường.

Mỗi IP có một bộ đếm cho từng handler. Cửa sổ 60 giây bắt đầu ở request đầu tiên. Login và register có hai bộ đếm riêng, mặc định 5 lượt/phút mỗi route. Các handler còn lại mặc định 120 lượt/phút. Mọi lượt gọi tới handler đều được tính, kể cả khi xác thực hoặc validation thất bại. Preflight CORS được xử lý trước guard. Khi vượt ngưỡng, API trả `429 TOO_MANY_REQUESTS` cùng `Retry-After` tính bằng giây.

Nếu thiếu `REDIS_URL`, Redis mất kết nối hoặc kiểm tra kéo dài hơn 250 ms, login và register trả `503 SERVICE_UNAVAILABLE`. Các route khác tiếp tục qua bước xác thực và phân quyền. Khi Redis phục hồi, API tự áp dụng lại hạn mức.

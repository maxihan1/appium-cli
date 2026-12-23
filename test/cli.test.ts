// CLI 명령이 Appium 에 보내는 요청 순서 · 출력 · session 파일을 본다. 네트워크는 fetch 가짜로 막는다

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { 가라앉기 } from '../src/appium.js';
import { run } from '../src/cli.js';
import * as 입구 from '../src/index.js';

import { 화면XML } from './fixture.js';

const fetchMock = vi.fn();
const env = { PLATFORM_APPIUM_URL: 'http://user:pw@farm:4723/wd/hub', PLATFORM_APP: '/apk/dev.apk' };
const 답 = (value: unknown, status = 200): Response => new Response(JSON.stringify({ value }), { status });

// 길마다 답을 정해 두고, 부른 순서를 `METHOD 경로` 로 모은다
function 가짜(): void {
  fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
    if (url.startsWith('http://farm:4723/api/devices?')) return 답({ devices: [{ serial: 'R3', model: 'SM-G996N', osVersion: '15', state: 'IDLE', detail: 'ready' }] });
    if (url === 'http://farm:4723/api/devices') return 답({ devices: [{ serial: 'R3', model: 'SM-G996N', osVersion: '15', state: 'OCCUPIED', detail: 'manual' }] });
    if (url.endsWith('/hold') && init.method === 'POST') return new Response(JSON.stringify({ held: { until: 0, now: 0 } }));
    if (url.endsWith('/hold')) return new Response(JSON.stringify({ released: true }));
    const path = url.replace('http://farm:4723/wd/hub', '');
    if (path === '/session') return 답({ sessionId: 's-1', capabilities: {} });
    if (path.endsWith('/source')) return 답(화면XML);
    if (path.endsWith('/element')) return 답({ 'element-6066-11e4-a52e-4f735466cecf': 'el-9' });
    if (path.endsWith('/screenshot')) return 답(Buffer.from('png').toString('base64'));
    if (path.endsWith('/current_package')) return 답('com.shop');
    return 답(init.method === 'DELETE' ? null : {});
  });
}
const 부른길 = (): string[] => (fetchMock.mock.calls as [string, RequestInit][]).map(([u, i]) => `${i.method} ${u.replace('http://farm:4723/wd/hub', '')}`);

beforeEach(async () => {
  Object.assign(가라앉기, { 최대_ms: 0, 간격_ms: 0, 찾기_ms: 10_000, 산출물_ms: 0, 산출물간격_ms: 0 });
  process.chdir(mkdtempSync(join(tmpdir(), 'appium-cli-')));
  fetchMock.mockReset();
  가짜();
  vi.stubGlobal('fetch', fetchMock);
  await run(['-s=probe', 'open'], env);
  fetchMock.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('open', () => {
  it('kit 과 같은 설정으로 session 을 열고, 계정은 머리로 옮기고, 첫 화면을 찍는다', async () => {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockClear();

    const out = await run(['-s=probe', 'open'], env);

    expect(out).toMatch(/^session probe 열림 \(s-1\)\n- Snapshot: \.appium-cli\/screen-\d+\.txt$/);
    expect(부른길()).toEqual(['POST /session', 'GET /session/s-1/source']);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from('user:pw').toString('base64')}`);
    expect(JSON.parse(init.body as string).capabilities.alwaysMatch['appium:app']).toBe('/apk/dev.apk');
  });

  it('토큰이 있으면 URL 안 계정 대신 Bearer 로 보낸다', async () => {
    await run(['-s=probe', 'snapshot'], { ...env, PLATFORM_APPIUM_TOKEN: 'pat_x' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://farm:4723/wd/hub/session/s-1/source');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer pat_x');
  });

  it('--token 이 환경값보다 앞선다', async () => {
    await run(['-s=probe', 'snapshot', '--token', 'pat_cli'], { ...env, PLATFORM_APPIUM_TOKEN: 'pat_env' });

    expect(((fetchMock.mock.calls[0] as [string, RequestInit])[1].headers as Record<string, string>).Authorization).toBe('Bearer pat_cli');
  });

  it('--filter · --app URL 을 그대로 싣는다', async () => {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockClear();

    await run(['-s=probe', 'open', '--app', 'https://farm/app.apk', '--filter', 'os>=13'], env);

    const caps = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string).capabilities.alwaysMatch;
    expect(caps).toMatchObject({ 'appium:app': 'https://farm/app.apk', 'farm:filter': 'os>=13' });
  });

  it('--app 이 패키지 이름이면 깔지 않고 appPackage 로 열고, app restart 가 그 꾸러미를 쓴다', async () => {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockClear();

    await run(['-s=probe', 'open', '--app', 'com.shop.app'], env);

    const caps = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string).capabilities.alwaysMatch;
    expect(caps['appium:appPackage']).toBe('com.shop.app');
    expect(caps).not.toHaveProperty('appium:app');
    expect(caps).not.toHaveProperty('appium:appActivity');
    expect(caps).not.toHaveProperty('appium:noReset');

    fetchMock.mockClear();
    expect(await run(['-s=probe', 'app', 'restart'], env)).toMatch(/^Ran: await 앱다시켜기\(driver, 'com\.shop\.app'\)/);
    expect(부른길()).not.toContain('GET /session/s-1/appium/device/current_package');
  });

  it('--cap 은 JSON 이면 JSON 값, 아니면 글 그대로 싣고 첫 = 에서 가르고 기본값을 덮는다', async () => {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockClear();

    await run(
      [
        '-s=probe', 'open',
        '--cap', 'appium:optionalIntentArguments=--es server http://host:3002?a=b',
        '--cap', 'appium:autoGrantPermissions=true',
        '--cap', 'appium:logcatFilterSpecs=["OkHttp:D","*:S"]',
        '--cap', 'appium:newCommandTimeout=600',
        '--cap', 'x:quoted="5"',
      ],
      env,
    );

    const caps = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string).capabilities.alwaysMatch;
    expect(caps).toMatchObject({
      'appium:app': '/apk/dev.apk',
      'appium:optionalIntentArguments': '--es server http://host:3002?a=b',
      'appium:autoGrantPermissions': true,
      'appium:logcatFilterSpecs': ['OkHttp:D', '*:S'],
      'appium:newCommandTimeout': 600,
      'x:quoted': '5',
    });
  });

  it('--cap 키가 비거나 = 가 없으면 Appium 을 부르지 않고 던진다', async () => {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockClear();

    await expect(run(['-s=probe', 'open', '--cap', '=true'], env)).rejects.toThrow('키가 비면 안 된다');
    await expect(run(['-s=probe', 'open', '--cap', 'appium:noReset'], env)).rejects.toThrow('키=값 꼴');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('같은 이름이 열려 있으면 Appium 을 부르지 않고 던진다', async () => {
    await expect(run(['-s=probe', 'open'], env)).rejects.toThrow('이미 열려 있다');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('tap', () => {
  it('desc 가 있으면 accessibility id 로 찾아 누르고, 코드 한 줄과 새 화면을 준다', async () => {
    const out = await run(['-s=probe', 'tap', 'e3'], env);

    expect(부른길()).toEqual(['POST /session/s-1/element', 'POST /session/s-1/element/el-9/click', 'GET /session/s-1/source']);
    expect(JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string)).toEqual({ using: 'accessibility id', value: '로그인 > 시작' });
    expect(out.split('\n')[0]).toBe("Ran: await driver.$('~로그인 > 시작').click()");
  });

  it('주소가 없으면 그 요소 가운데를 누르고 코드는 내지 않는다', async () => {
    const out = await run(['-s=probe', 'tap', 'e2'], env);

    expect(부른길()[0]).toBe('POST /session/s-1/actions');
    expect(out.split('\n')[0]).toBe('Ran: // 주소 없음 — desc 도 id 도 없다. text= 로 찾지 않는다 (좌표 20,30 를 눌렀다)');
  });

  it('ref 대신 선택자(~desc · id=)를 주면 마지막 화면을 안 보고 그 선택자로 찾아 누르고 넣는다', async () => {
    const 누름 = await run(['-s=probe', 'tap', '~Login button'], env);
    const 넣음 = await run(['-s=probe', 'fill', 'id=com.shop:id/pw', 'secret'], env);

    expect(부른길().filter((p) => !p.endsWith('/source'))).toEqual([
      'POST /session/s-1/element',
      'POST /session/s-1/element/el-9/click',
      'POST /session/s-1/element',
      'POST /session/s-1/element/el-9/value',
    ]);
    const 찾음 = (fetchMock.mock.calls as [string, RequestInit][]).filter(([u]) => u.endsWith('/element')).map(([, i]) => JSON.parse(i.body as string));
    expect(찾음).toEqual([{ using: 'accessibility id', value: 'Login button' }, { using: 'id', value: 'com.shop:id/pw' }]);
    expect(누름.split('\n')[0]).toBe("Ran: await driver.$('~Login button').click()");
    expect(넣음.split('\n')[0]).toBe("Ran: await driver.$('id=com.shop:id/pw').setValue('secret')");
  });

  it('선택자로 못 찾으면 찾기_ms 동안 다시 찾고 까닭을 붙여 던진다', async () => {
    가라앉기.찾기_ms = 0;
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) =>
      url.endsWith('/element') ? 답({ error: 'no such element', message: 'none' }, 404) : 기본(url, init),
    );

    await expect(run(['-s=probe', 'tap', '~없는 버튼'], env)).rejects.toThrow('~없는 버튼 를 지금 화면에서 못 찾았다 — Appium 이 HTTP 404 로 답했다: none');
  });

  it('꾸러미 없는 id(Compose testTag)를 못 찾으면 disableIdLocatorAutocompletion 을 알린다 — 꾸러미 있는 id 는 안 붙인다', async () => {
    가라앉기.찾기_ms = 0;
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) =>
      url.endsWith('/element') ? 답({ error: 'no such element', message: 'none' }, 404) : 기본(url, init),
    );

    await expect(run(['-s=probe', 'tap', 'id=login_id'], env)).rejects.toThrow('none — 꾸러미 없는 id(Compose testTag)는 open 에 --cap appium:disableIdLocatorAutocompletion=true 가 있어야 찾힌다');
    await expect(run(['-s=probe', 'tap', 'id=com.shop:id/pw'], env)).rejects.toThrow(/none$/);
  });

  it('주소 없는 칸의 fill 은 가운데를 누르고 element/active 가 잡힐 때까지 다시 묻는다', async () => {
    const 기본 = fetchMock.getMockImplementation()!;
    let 물음 = 0;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (!url.endsWith('/element/active')) return 기본(url, init);
      물음++;
      return 물음 < 3 ? 답({ error: 'no such element', message: 'none' }, 404) : 답({ 'element-6066-11e4-a52e-4f735466cecf': 'el-7' });
    });

    const out = await run(['-s=probe', 'fill', 'e2', 'hi'], env);

    expect(부른길().filter((p) => !p.endsWith('/source'))).toEqual([
      'POST /session/s-1/actions',
      'GET /session/s-1/element/active',
      'GET /session/s-1/element/active',
      'GET /session/s-1/element/active',
      'POST /session/s-1/element/el-7/value',
    ]);
    expect(out.split('\n')[0]).toBe('Ran: // 주소 없음 — desc 도 id 도 없다. text= 로 찾지 않는다 (좌표 20,30 칸에 넣었다)');
  });

  it('마지막 화면에 없는 ref 는 Appium 을 부르지 않고 던진다', async () => {
    await expect(run(['-s=probe', 'tap', 'e99'], env)).rejects.toThrow('ref e99 가 마지막 화면에 없다');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('액션 뒤 화면', () => {
  it('화면이 늦게 바뀌면 바뀌고 가라앉을 때까지 다시 읽는다', async () => {
    Object.assign(가라앉기, { 최대_ms: 1000, 간격_ms: 1 });
    const 새화면 = 화면XML.replace('로그인 > 시작', '상품 목록');
    const 차례 = [화면XML, 화면XML, 새화면, 새화면];
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/source') ? 답(차례.shift() ?? 새화면) : 기본(url, init)));

    const out = await run(['-s=probe', 'tap', 'e3'], env);

    expect(부른길().filter((p) => p.endsWith('/source'))).toHaveLength(4);
    const 파일 = out.split('- Snapshot: ')[1]!;
    expect(await import('node:fs/promises').then((f) => f.readFile(파일, 'utf8'))).toContain('desc="상품 목록"');
  });
});

describe('그 밖의 명령', () => {
  it('fill 은 요소에 값을 보내고 setValue 코드를 준다', async () => {
    const out = await run(['-s=probe', 'fill', 'e4', "a'b"], env);

    expect(부른길().slice(0, 2)).toEqual(['POST /session/s-1/element', 'POST /session/s-1/element/el-9/value']);
    expect(out.split('\n')[0]).toBe("Ran: await driver.$('id=com.shop:id/pw').setValue('a\\'b')");
  });

  it('fill --submit 은 값을 넣은 뒤 performEditorAction done 을 보내고 Ran 줄을 하나 더 준다', async () => {
    const out = await run(['-s=probe', 'fill', 'e4', 'pw', '--submit'], env);

    expect(부른길().slice(0, 3)).toEqual(['POST /session/s-1/element', 'POST /session/s-1/element/el-9/value', 'POST /session/s-1/execute/sync']);
    expect(JSON.parse((fetchMock.mock.calls[2] as [string, RequestInit])[1].body as string)).toEqual({ script: 'mobile: performEditorAction', args: [{ action: 'done' }] });
    expect(out.split('\n').slice(0, 2)).toEqual([
      "Ran: await driver.$('id=com.shop:id/pw').setValue('pw')",
      "Ran: await driver.execute('mobile: performEditorAction', { action: 'done' })",
    ]);
    expect(out.split('\n')[2]).toMatch(/^- Snapshot: /);
  });

  it('hide-keyboard 는 hide_keyboard 를 부르고 hideKeyboard 코드와 새 화면을 준다', async () => {
    const out = await run(['-s=probe', 'hide-keyboard'], env);

    expect(부른길()).toEqual(['POST /session/s-1/appium/device/hide_keyboard', 'GET /session/s-1/source']);
    expect(out.split('\n')[0]).toBe('Ran: await driver.hideKeyboard()');
  });

  it('generate-locator 는 Appium 을 부르지 않고 선택자를 준다', async () => {
    expect(await run(['-s=probe', 'generate-locator', 'e4'], env)).toBe("driver.$('id=com.shop:id/pw')");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('attrs 는 Appium 을 부르지 않고 원래 속성을 한 줄에 하나 — 비밀번호 칸 text 는 안 낸다', async () => {
    expect((await run(['-s=probe', 'attrs', 'e4'], env)).split('\n')).toEqual([
      'resource-id=com.shop:id/pw',
      'content-desc=',
      'bounds=[10,80][30,90]',
      'clickable=true',
      'index=2',
      'password=true',
      'scrollable=false',
    ]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('attrs 는 class · resource-id · content-desc · text · hint 다음 알파벳 차례, 줄바꿈은 \\n', async () => {
    const 입력칸 =
      '<hierarchy width="1080" height="2400"><android.widget.EditText index="0" text="첫&#10;둘" hint="이메일" focusable="true" ' +
      'class="android.widget.EditText" bounds="[0,0][10,10]" content-desc="" resource-id="com.shop:id/email" /></hierarchy>';
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/source') ? 답(입력칸) : 기본(url, init)));
    await run(['-s=probe', 'snapshot'], env);

    expect((await run(['-s=probe', 'attrs', 'e1'], env)).split('\n')).toEqual([
      'class=android.widget.EditText',
      'resource-id=com.shop:id/email',
      'content-desc=',
      'text=첫\\n둘',
      'hint=이메일',
      'bounds=[0,0][10,10]',
      'focusable=true',
      'index=0',
    ]);
  });

  it('attrs 도 마지막 화면에 없는 ref 는 generate-locator 와 같이 던진다', async () => {
    await expect(run(['-s=probe', 'attrs', 'e99'], env)).rejects.toThrow('ref e99 가 마지막 화면에 없다 — snapshot 을 다시 찍고 거기 ref 를 쓴다');
    await expect(run(['-s=probe', 'attrs'], env)).rejects.toThrow('ref (없음) 가 마지막 화면에 없다');
  });

  it('find 는 마지막 화면에서 줄을 찾는다', async () => {
    expect(await run(['-s=probe', 'find', '--regex', '로그인|Jerry'], env)).toBe(
      'TextView text="Tom & Jerry > 1" [10,20][30,40] [ref=e2]\nButton desc="로그인 > 시작" 클릭 꺼짐 [10,50][30,70] [ref=e3]',
    );
  });

  it('find --regex 에 g 를 붙여도 줄을 건너뛰지 않는다', async () => {
    expect((await run(['-s=probe', 'find', '--regex', '/^ /g'], env)).split('\n')).toHaveLength(3);
  });

  it('attrs — 속성 없이 찍힌 옛 session 파일이면 snapshot 을 다시 찍으라고 한다', async () => {
    const 파일 = '.appium-cli/probe.json';
    const 세션 = JSON.parse(readFileSync(파일, 'utf8')) as { refs: Record<string, { 속성?: unknown }> };
    for (const el of Object.values(세션.refs)) delete el.속성;
    writeFileSync(파일, JSON.stringify(세션));

    await expect(run(['-s=probe', 'attrs', 'e3'], env)).rejects.toThrow('snapshot 을 다시 찍고');
  });

  it('find --regex 는 /식/i 꼴로 플래그를 받는다', async () => {
    expect(await run(['-s=probe', 'find', '--regex', '/jerry/i'], env)).toBe('TextView text="Tom & Jerry > 1" [10,20][30,40] [ref=e2]');
  });

  it('swipe 는 화면 크기로 swipeGesture 를 부른다', async () => {
    const out = await run(['-s=probe', 'swipe', 'up'], env);

    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.args[0]).toMatchObject({ left: 108, top: 480, width: 864, height: 1440, direction: 'up' });
    expect(out.split('\n')[0]).toBe("Ran: await driver.swipe({ direction: 'up' })");
  });

  it('close 는 session 을 지우고 파일도 지운다', async () => {
    expect(await run(['-s=probe', 'close'], env)).toBe('session probe 닫힘');
    expect(부른길()).toEqual(['DELETE /session/s-1']);
    expect(existsSync('.appium-cli/probe.json')).toBe(false);
  });

  it('끊긴 session 이면 까닭에 다시 열라는 말을 붙인다', async () => {
    fetchMock.mockResolvedValueOnce(답({ error: 'invalid session id', message: 'gone' }, 404));

    await expect(run(['-s=probe', 'back'], env)).rejects.toThrow('HTTP 404 로 답했다: gone — session 이 끝났다. open 부터 다시 한다');
  });
});

describe('swipe-in · drag · pinch-open · pinch-close · tap-xy', () => {
  const 손짓들 = (): { script: string; args: Record<string, unknown>[] }[] =>
    (fetchMock.mock.calls as [string, RequestInit][]).filter(([u]) => u.endsWith('/execute/sync')).map(([, init]) => JSON.parse(init.body as string));
  const 첫줄 = (out: string): string => out.split('\n')[0]!;

  it('swipe-in 은 찾은 요소 안에서 kit 요소안에서밀기 와 같은 swipeGesture 를 보내고, 주소 없는 ref 는 그 요소 상자 안에서 민다', async () => {
    const out = await run(['-s=probe', 'swipe-in', 'e3', 'left'], env);
    expect(손짓들()).toEqual([{ script: 'mobile: swipeGesture', args: [{ elementId: 'el-9', direction: 'left', percent: 0.75 }] }]);
    expect(첫줄(out)).toBe("Ran: await 요소안에서밀기(driver, '~로그인 > 시작', '왼쪽')");

    fetchMock.mockClear();
    const 상자 = await run(['-s=probe', 'swipe-in', 'e2', 'down'], env);
    expect(손짓들()[0]!.args[0]).toEqual({ left: 12, top: 22, width: 16, height: 16, direction: 'down', percent: 0.75 });
    expect(첫줄(상자)).toBe('Ran: // 주소 없음 — desc 도 id 도 없다. text= 로 찾지 않는다 (요소 [10,20][30,40] 안에서 아래로 밀었다)');
  });

  it('밀어서 삭제처럼 손동작 뒤에 뜬 스낵바도 Toast 줄로 덧붙인다', async () => {
    가라앉기.토스트더_ms = 0;
    const 기본 = fetchMock.getMockImplementation()!;
    const 토스트XML = 화면XML.replace('</hierarchy>', '<android.widget.Toast index="3" text="삭제됐어요" clickable="false" scrollable="false" bounds="[0,0][1,1]" resource-id="" content-desc="" /></hierarchy>');
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/source') ? 답(토스트XML) : 기본(url, init)));
    try {
      expect((await run(['-s=probe', 'swipe-in', 'e3', 'left'], env)).split('\n').slice(-1)).toEqual(['Toast: 「삭제됐어요」']);
    } finally {
      가라앉기.토스트더_ms = 300;
    }
  });

  it('swipe-in 은 방향이 틀리거나 없는 ref 면 밀지 않고 던진다', async () => {
    await expect(run(['-s=probe', 'swipe-in', 'e3', 'sideways'], env)).rejects.toThrow('swipe-in 방향은 up · down · left · right 다');
    await expect(run(['-s=probe', 'swipe-in', 'e3'], env)).rejects.toThrow('swipe-in 방향은');
    await expect(run(['-s=probe', 'swipe-in', 'e99', 'up'], env)).rejects.toThrow('ref e99 가 마지막 화면에 없다');
    expect(손짓들()).toEqual([]);
  });

  it('drag 는 두 요소를 찾아 놓을 요소의 가운데로 dragGesture 를 보내고 끌어놓기 코드를 준다', async () => {
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/rect') ? 답({ x: 100, y: 200, width: 50, height: 61 }) : 기본(url, init)));

    const out = await run(['-s=probe', 'drag', 'e3', 'id=com.shop:id/pw'], env);
    expect(손짓들()).toEqual([{ script: 'mobile: dragGesture', args: [{ elementId: 'el-9', endX: 125, endY: 231, speed: 500 }] }]);
    expect(첫줄(out)).toBe("Ran: await 끌어놓기(driver, '~로그인 > 시작', 'id=com.shop:id/pw')");
  });

  it('drag 는 주소 없는 ref 가 끼면 두 ref 의 가운데 좌표로 끌고 좌표 주석을 준다 — 선택자와 섞이면 던진다', async () => {
    const out = await run(['-s=probe', 'drag', 'e2', 'e3'], env);
    expect(손짓들()[0]!.args[0]).toEqual({ startX: 20, startY: 30, endX: 20, endY: 60, speed: 500 });
    expect(첫줄(out)).toBe('Ran: // 주소 없음 — desc 도 id 도 없다. text= 로 찾지 않는다 (좌표 20,30 에서 20,60 로 끌었다)');

    fetchMock.mockClear();
    await expect(run(['-s=probe', 'drag', '~로그인 > 시작', 'e2'], env)).rejects.toThrow('~로그인 > 시작 는 선택자다 — 주소 없는 ref 와 함께 끌 때는 둘 다 ref 로 준다');
    await expect(run(['-s=probe', 'drag', 'e3'], env)).rejects.toThrow('drag 에 어디서 · 어디로 둘이 필요하다');
    expect(손짓들()).toEqual([]);
  });

  it('pinch-open · pinch-close 는 찾은 요소에서 벌리기 · 오므리기와 같은 손짓을 보내고, 주소 없는 ref 는 상자로 보낸다', async () => {
    const 벌림 = await run(['-s=probe', 'pinch-open', 'e3'], env);
    expect(손짓들()).toEqual([{ script: 'mobile: pinchOpenGesture', args: [{ elementId: 'el-9', percent: 0.75 }] }]);
    expect(첫줄(벌림)).toBe("Ran: await 벌리기(driver, '~로그인 > 시작')");

    fetchMock.mockClear();
    expect(첫줄(await run(['-s=probe', 'pinch-close', '~로그인 > 시작'], env))).toBe("Ran: await 오므리기(driver, '~로그인 > 시작')");
    expect(손짓들()[0]!.script).toBe('mobile: pinchCloseGesture');

    fetchMock.mockClear();
    const 상자 = await run(['-s=probe', 'pinch-close', 'e2'], env);
    expect(손짓들()[0]!.args[0]).toEqual({ left: 12, top: 22, width: 16, height: 16, percent: 0.75 });
    expect(첫줄(상자)).toContain('(요소 [10,20][30,40] 에서 두 손가락을 오므렸다)');
  });

  it('tap-xy 는 좌표를 누르기만 하고 케이스에 옮길 코드 없이 주석만 준다 — 정수가 아닌 좌표는 던진다', async () => {
    const out = await run(['-s=probe', 'tap-xy', '500', '600'], env);
    const [, init] = (fetchMock.mock.calls as [string, RequestInit][]).find(([u]) => u.endsWith('/actions'))!;
    expect(JSON.parse(init.body as string).actions[0].actions[0]).toEqual({ type: 'pointerMove', duration: 0, x: 500, y: 600 });
    expect(첫줄(out)).toBe('Ran: // 좌표 누르기는 케이스에 옮기지 않는다 — 요소가 없는 자리는 케이스에서 보류다 (좌표 500,600 를 눌렀다)');

    fetchMock.mockClear();
    for (const 틀림 of [['x', '5'], ['1.5', '5'], ['5']]) {
      await expect(run(['-s=probe', 'tap-xy', ...틀림], env)).rejects.toThrow('tap-xy 는 0 이상의 정수 좌표 둘이다');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('draw · exec', () => {
  const 동작 = (): unknown[] => {
    const [, init] = (fetchMock.mock.calls as [string, RequestInit][]).find(([u]) => u.endsWith('/actions'))!;
    return JSON.parse(init.body as string).actions[0].actions;
  };
  const 첫줄 = (out: string): string => out.split('\n')[0]!;

  it('draw 는 찾은 요소의 상자 안 % 자리를 누른 채 이어 긋고 kit 요소위에그리기 줄을 준다', async () => {
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/rect') ? 답({ x: 100, y: 200, width: 400, height: 100 }) : 기본(url, init)));

    const out = await run(['-s=probe', 'draw', 'e3', '10,50', '50,0', '100,100'], env);
    expect(동작()).toEqual([
      { type: 'pointerMove', duration: 0, x: 140, y: 250 },
      { type: 'pointerDown', button: 0 },
      { type: 'pause', duration: 100 },
      { type: 'pointerMove', duration: 200, x: 300, y: 200 },
      { type: 'pointerMove', duration: 200, x: 499, y: 299 },
      { type: 'pointerUp', button: 0 },
    ]);
    expect(첫줄(out)).toBe("Ran: await 요소위에그리기(driver, '~로그인 > 시작', [[10, 50], [50, 0], [100, 100]])");
  });

  it('draw 는 점 하나면 그 자리를 짧게 누르고, 주소 없는 ref 는 화면 글의 상자로 긋고 주석만 준다', async () => {
    const out = await run(['-s=probe', 'draw', 'e2', '50,50'], env);
    expect(동작()).toEqual([
      { type: 'pointerMove', duration: 0, x: 20, y: 30 },
      { type: 'pointerDown', button: 0 },
      { type: 'pause', duration: 50 },
      { type: 'pointerUp', button: 0 },
    ]);
    expect(첫줄(out)).toBe('Ran: // 주소 없음 — desc 도 id 도 없다. text= 로 찾지 않는다 (요소 [10,20][30,40] 안 [[50, 50]] 을 그었다)');
  });

  it('draw 는 점이 없거나 % 꼴이 아니면 긋지 않고 던진다', async () => {
    for (const 틀림 of [[], ['10'], ['101,5'], ['--', '-1,5'], ['a,b']]) {
      await expect(run(['-s=probe', 'draw', 'e3', ...틀림], env)).rejects.toThrow('draw ');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('exec 는 읽기 명령만 부르고 답을 JSON 으로 준다 — 케이스에 옮길 코드는 없다', async () => {
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/execute/sync') ? 답({ statusBar: { height: 63 } }) : 기본(url, init)));

    const out = await run(['-s=probe', 'exec', 'mobile: getSystemBars'], env);
    expect(out).toBe('Ran: // 살펴보기 전용 — 케이스에 옮기지 않는다 (mobile: getSystemBars)\n{\n  "statusBar": {\n    "height": 63\n  }\n}');
    await run(['-s=probe', 'exec', 'queryAppState', '{"appId":"com.shop"}'], env);
    const 보낸 = (fetchMock.mock.calls as [string, RequestInit][]).filter(([u]) => u.endsWith('/execute/sync')).map(([, i]) => JSON.parse(i.body as string));
    expect(보낸).toEqual([
      { script: 'mobile: getSystemBars', args: [{}] },
      { script: 'mobile: queryAppState', args: [{ appId: 'com.shop' }] },
    ]);
  });

  it('exec 는 폰 셸 · 부품이 있는 명령 · 목록 밖 명령 · 객체가 아닌 인자를 부르지 않고 던진다', async () => {
    await expect(run(['-s=probe', 'exec', 'mobile: shell', '{"command":"rm"}'], env)).rejects.toThrow('exec 는 mobile: shell 을 부르지 않는다 — 폰 셸은 열지 않는다');
    await expect(run(['-s=probe', 'exec', 'mobile: setConnectivity'], env)).rejects.toThrow('phone network · 케이스는 폰상태에서');
    await expect(run(['-s=probe', 'exec', 'mobile: stopService', '{"component":"io.appium.settings/.LocationService"}'], env)).rejects.toThrow('가짜 위치는 phone location reset');
    await expect(run(['-s=probe', 'exec', 'mobile: fingerprint'], env)).rejects.toThrow('exec 는 읽기만 하는 명령만 부른다');
    await expect(run(['-s=probe', 'exec'], env)).rejects.toThrow('받은 것: (없음)');
    await expect(run(['-s=probe', 'exec', 'getSystemBars', '[1]'], env)).rejects.toThrow('exec 의 인자는 JSON 객체다');
    await expect(run(['-s=probe', 'exec', 'getSystemBars', '{x'], env)).rejects.toThrow('exec 의 인자는 JSON 객체다');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('clear · press · type · clipboard', () => {
  const 보낸 = (): { script: string; args: Record<string, unknown>[] }[] =>
    (fetchMock.mock.calls as [string, RequestInit][]).filter(([u]) => u.endsWith('/execute/sync')).map(([, init]) => JSON.parse(init.body as string));
  const 첫줄 = (out: string): string => out.split('\n')[0]!;
  const 답바꿈 = (script: string, value: unknown): void => {
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/execute/sync') && String(init.body).includes(script) ? 답(value) : 기본(url, init)));
  };

  it('clear 는 찾은 칸을 비우고 칸비우기 코드를 준다 — 주소 없는 칸은 눌러 포커스를 준 뒤 비운다', async () => {
    const out = await run(['-s=probe', 'clear', 'id=com.shop:id/pw'], env);
    expect(부른길()).toContain('POST /session/s-1/element/el-9/clear');
    expect(부른길()).not.toContain('POST /session/s-1/element/el-9/value');
    expect(첫줄(out)).toBe("Ran: await 칸비우기(await driver.$('id=com.shop:id/pw').getElement())");

    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/element/active') ? 답({ 'element-6066-11e4-a52e-4f735466cecf': 'el-7' }) : 기본(url, init)));
    fetchMock.mockClear();
    const 좌표 = await run(['-s=probe', 'clear', 'e2'], env);
    expect(부른길().filter((p) => !p.endsWith('/source'))).toEqual(['POST /session/s-1/actions', 'GET /session/s-1/element/active', 'POST /session/s-1/element/el-7/clear']);
    expect(첫줄(좌표)).toBe('Ran: // 주소 없음 — desc 도 id 도 없다. text= 로 찾지 않는다 (좌표 20,30 칸을 비웠다)');
    await expect(run(['-s=probe', 'clear', 'e4', '--submit'], env)).rejects.toThrow('clear 는 --submit 을 받지 않는다');
  });

  it('press 는 키 이름을 keycode 로 바꿔 pressKey 를 보내고 키누르기 코드를 준다 — 모르는 키는 보내지 않는다', async () => {
    const 키들 = { home: ['홈', 3], recent: ['최근 앱', 187], delete: ['지우기', 67], tab: ['탭', 61], paste: ['붙여 넣기', 279] } as const;
    for (const [키, [이름, keycode]] of Object.entries(키들)) {
      fetchMock.mockClear();
      const out = await run(['-s=probe', 'press', 키], env);
      expect(보낸()).toEqual([{ script: 'mobile: pressKey', args: [{ keycode }] }]);
      expect(첫줄(out)).toBe(`Ran: await 키누르기(driver, '${이름}')`);
    }
    fetchMock.mockClear();
    for (const 틀림 of [['enter'], ['constructor'], []]) {
      await expect(run(['-s=probe', 'press', ...틀림], env)).rejects.toThrow('press 키는 home · recent · delete · tab · paste 다 — 키보드 완료는 fill --submit, 뒤로는 back');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('type 은 포커스 칸에 한 글자씩 mobile: type 으로 치고 포커스칸에치기 코드를 준다 — 폰이 안 받으면 던진다', async () => {
    const out = await run(['-s=probe', 'type', "12'34"], env);
    expect(보낸()).toEqual([..."12'34"].map((text) => ({ script: 'mobile: type', args: [{ text }] })));
    expect(첫줄(out)).toBe("Ran: await 포커스칸에치기(driver, '12\\'34')");

    await expect(run(['-s=probe', 'type'], env)).rejects.toThrow('type 에 칠 글이 필요하다');
    답바꿈('mobile: type', false);
    await expect(run(['-s=probe', 'type', '1234'], env)).rejects.toThrow('폰이 글을 받지 않았다');
  });

  it('clipboard 는 읽은 base64 를 글로 풀어 주고, write 는 base64 로 보낸다 — 화면은 안 찍는다', async () => {
    답바꿈('mobile: getClipboard', Buffer.from('쿠폰 A1', 'utf8').toString('base64'));
    expect(await run(['-s=probe', 'clipboard'], env)).toBe('Ran: await 클립보드읽기(driver)\nClipboard: 「쿠폰 A1」');

    fetchMock.mockClear();
    expect(await run(['-s=probe', 'clipboard', 'write', '쿠폰 A1'], env)).toBe("Ran: await 클립보드쓰기(driver, '쿠폰 A1')");
    expect(보낸()).toEqual([{ script: 'mobile: setClipboard', args: [{ content: Buffer.from('쿠폰 A1', 'utf8').toString('base64'), contentType: 'plaintext' }] }]);
    expect(부른길().some((p) => p.endsWith('/source'))).toBe(false);
    await expect(run(['-s=probe', 'clipboard', 'write'], env)).rejects.toThrow('clipboard 는 인자 없이(읽기) · write <글> 이다');
  });
});

describe('long-press · double-tap · wait · toast', () => {
  const 토스트XML = 화면XML.replace(
    '</hierarchy>',
    '<android.widget.Toast index="3" text="저장됐어요" clickable="false" scrollable="false" bounds="[0,0][1,1]" resource-id="" content-desc="" /></hierarchy>',
  );
  const 소스를 = (xml: () => string): void => {
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/source') ? 답(xml()) : 기본(url, init)));
  };
  const 손가락동작 = (): { type: string; duration?: number; x?: number; y?: number }[] => {
    const [, init] = (fetchMock.mock.calls as [string, RequestInit][]).find(([u]) => u.endsWith('/actions'))!;
    return JSON.parse(init.body as string).actions[0].actions;
  };

  beforeEach(() => {
    가라앉기.토스트더_ms = 0;
  });
  afterEach(() => {
    가라앉기.토스트더_ms = 300;
  });

  const 보낸몸 = (끝: string): { script?: string; args?: { elementId: string; duration: number }[] }[] =>
    (fetchMock.mock.calls as [string, RequestInit][]).filter(([u]) => u.endsWith(끝)).map(([, init]) => JSON.parse(init.body as string));

  it('long-press 는 선택자를 실제로 찾아 케이스와 같은 longClickGesture 로 누르고 길게누르기 코드를 준다 — --ms 는 코드에도 실린다', async () => {
    const out = await run(['-s=probe', 'long-press', 'e3'], env);

    expect(부른길().filter((p) => !p.endsWith('/source'))).toEqual(['POST /session/s-1/element', 'POST /session/s-1/execute/sync']);
    expect(보낸몸('/execute/sync')[0]).toEqual({ script: 'mobile: longClickGesture', args: [{ elementId: 'el-9', duration: 1200 }] });
    expect(out.split('\n')[0]).toBe("Ran: await 길게누르기(driver, '~로그인 > 시작')");
    expect(out.split('\n')[1]).toMatch(/^- Snapshot: /);

    fetchMock.mockClear();
    const 긴 = await run(['-s=probe', 'long-press', '~Login button', '--ms', '2500'], env);
    expect(보낸몸('/execute/sync')[0]?.args?.[0]?.duration).toBe(2500);
    expect(긴.split('\n')[0]).toBe("Ran: await 길게누르기(driver, '~Login button', 2500)");
  });

  it('long-press 는 주소 없는 ref 면 tap 처럼 좌표를 길게 누르고 좌표 주석을 준다', async () => {
    const 좌표 = await run(['-s=probe', 'long-press', 'e2'], env);

    expect(손가락동작()).toEqual([
      { type: 'pointerMove', duration: 0, x: 20, y: 30 },
      { type: 'pointerDown', button: 0 },
      { type: 'pause', duration: 1200 },
      { type: 'pointerUp', button: 0 },
    ]);
    expect(좌표.split('\n')[0]).toBe('Ran: // 주소 없음 — desc 도 id 도 없다. text= 로 찾지 않는다 (좌표 20,30 를 길게 눌렀다)');
    await expect(run(['-s=probe', 'long-press', 'e3', '--ms', '60000'], env)).rejects.toThrow('--ms 은 30000 까지다');
  });

  it('long-press 는 못 찾는 선택자 · 없는 ref · 잘못된 --ms 에서 누르지 않고 던진다', async () => {
    가라앉기.찾기_ms = 0;
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/element') ? 답({ error: 'no such element', message: 'none' }, 404) : 기본(url, init)));

    await expect(run(['-s=probe', 'long-press', '~없는 버튼'], env)).rejects.toThrow('~없는 버튼 를 지금 화면에서 못 찾았다');
    await expect(run(['-s=probe', 'long-press', 'e99'], env)).rejects.toThrow('ref e99 가 마지막 화면에 없다');
    await expect(run(['-s=probe', 'long-press', 'e3', '--ms', '0'], env)).rejects.toThrow('--ms 은 1 이상의 정수');
    expect(부른길().some((p) => p.endsWith('/actions') || p.endsWith('/execute/sync'))).toBe(false);
  });

  it('double-tap 은 케이스의 두번누르기처럼 찾은 요소를 두 번 누르고, 주소 없는 ref 는 좌표를 짧게 두 번 누른다', async () => {
    const out = await run(['-s=probe', 'double-tap', 'e3'], env);

    expect(부른길().filter((p) => p.endsWith('/click'))).toHaveLength(2);
    expect(out.split('\n')[0]).toBe("Ran: await 두번누르기(await driver.$('~로그인 > 시작').getElement())");

    fetchMock.mockClear();
    const 좌표 = await run(['-s=probe', 'double-tap', 'e2'], env);
    expect(손가락동작().filter((a) => a.type === 'pointerDown')).toHaveLength(2);
    expect(좌표.split('\n')[0]).toContain('를 두 번 눌렀다');
  });

  it('double-tap 은 없는 ref 에서 누르지 않고 던진다', async () => {
    await expect(run(['-s=probe', 'double-tap', 'e99'], env)).rejects.toThrow('ref e99 가 마지막 화면에 없다');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tap · long-press 는 누른 뒤 본 토스트를 끝에 Toast 줄로 덧붙이고, fill 은 안 덧붙인다', async () => {
    소스를(() => 토스트XML);

    expect((await run(['-s=probe', 'tap', 'e3'], env)).split('\n').slice(-1)).toEqual(['Toast: 「저장됐어요」']);
    // 앞 화면에 이미 있던 토스트는 지난 것이라 안 덧붙인다 — 토스트 없는 화면을 한 번 읽고 다시 누른다
    expect((await run(['-s=probe', 'long-press', 'e3'], env)).split('\n').slice(-1)[0]).toMatch(/^- Snapshot: /);
    소스를(() => 화면XML);
    await run(['-s=probe', 'snapshot'], env);
    소스를(() => 토스트XML);
    expect((await run(['-s=probe', 'long-press', 'e3'], env)).split('\n').slice(-1)).toEqual(['Toast: 「저장됐어요」']);
    expect(await run(['-s=probe', 'fill', 'e4', 'x'], env)).not.toContain('Toast:');
  });

  it('wait 는 선택자가 뜰 때까지 화면을 다시 읽고, 걸린 ms · Ran 줄 · 새 화면을 준다', async () => {
    const 차례 = ['<hierarchy width="1080" height="2400" />', '<hierarchy width="1080" height="2400" />'];
    소스를(() => 차례.shift() ?? 화면XML);

    const out = await run(['-s=probe', 'wait', '~로그인 > 시작'], env);

    expect(부른길().filter((p) => p.endsWith('/source')).length).toBeGreaterThanOrEqual(4);
    expect(out.split('\n')[0]).toBe("Ran: await 뜰때까지(driver, '~로그인 > 시작')");
    expect(out.split('\n')[1]).toMatch(/^Waited: \d+ms$/);
    expect(out.split('\n')[2]).toMatch(/^- Snapshot: /);
  });

  it('wait --text 는 Ran 줄 없이 글자를 가진 요소를 기다리고, id 는 글자 그대로만 맞춘다 — 짧은 이름은 케이스에서 못 찾는다', async () => {
    const 글 = await run(['-s=probe', 'wait', '--text', 'Jerry'], env);
    const 이름 = await run(['-s=probe', 'wait', 'id=com.shop:id/pw'], env);

    expect(글.split('\n')[0]).toMatch(/^Waited: \d+ms$/);
    expect(이름.split('\n')[0]).toBe("Ran: await 뜰때까지(driver, 'id=com.shop:id/pw')");
    await expect(run(['-s=probe', 'wait', 'id=pw', '--timeout', '1'], env)).rejects.toThrow('뜨지 않았다');
  });

  it('wait --gone 은 사라질 때까지 기다리고 사라짐 코드를 준다', async () => {
    const out = await run(['-s=probe', 'wait', '~없는 버튼', '--gone'], env);

    expect(out.split('\n')[0]).toBe("Ran: await 사라질때까지(driver, '~없는 버튼')");
  });

  it('wait 는 시간 안에 안 뜨거나 안 사라지면 까닭을 던지고 인자가 틀리면 Appium 을 안 부른다', async () => {
    await expect(run(['-s=probe', 'wait', '~없는 버튼', '--timeout', '20'], env)).rejects.toThrow('~없는 버튼 — 0.02초 안에 뜨지 않았다');
    await expect(run(['-s=probe', 'wait', '~로그인 > 시작', '--gone', '--timeout', '20'], env)).rejects.toThrow('0.02초 안에 사라지지 않았다');

    fetchMock.mockClear();
    await expect(run(['-s=probe', 'wait', 'e3'], env)).rejects.toThrow('ref 가 아니라 선택자');
    await expect(run(['-s=probe', 'wait'], env)).rejects.toThrow('선택자');
    await expect(run(['-s=probe', 'wait', '~a', '--text', 'b'], env)).rejects.toThrow('선택자');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('toast 는 본 토스트 글을 한 줄씩 내고, 하나도 못 보면 던진다', async () => {
    소스를(() => 토스트XML);
    expect(await run(['-s=probe', 'toast', '--timeout', '50'], env)).toBe('Toast: 「저장됐어요」');

    소스를(() => 화면XML);
    await expect(run(['-s=probe', 'toast', '--timeout', '20'], env)).rejects.toThrow('토스트를 못 봤다 — 누른 바로 뒤에 부른다');
  });
});

describe('디바이스 팜', () => {
  const 주소들 = (): string[] => (fetchMock.mock.calls as [string, RequestInit][]).map(([u, i]) => `${i.method} ${u}`);

  it('devices 는 /wd/hub 를 뗀 팜 주소에서 폰과 상태를 보인다', async () => {
    expect(await run(['devices'], env)).toBe('R3 SM-G996N Android 15 OCCUPIED(manual)');
    expect(주소들()).toEqual(['GET http://farm:4723/api/devices']);
  });

  it('hold 는 udid 가 없으면 빈 폰 하나를 골라 30분 잡고, release 는 그 폰을 놓는다', async () => {
    expect(await run(['hold'], env)).toMatch(/^폰 R3 잡음 — \d\d:\d\d 까지/);
    expect(await run(['release'], env)).toBe('폰 R3 놓음 — 팜이 깐 앱 · 앱 데이터를 정리한다');

    expect(주소들()).toEqual([
      'GET http://farm:4723/api/devices?status=idle',
      'POST http://farm:4723/api/devices/R3/hold',
      'DELETE http://farm:4723/api/devices/R3/hold',
    ]);
    const 사용본문 = JSON.parse((fetchMock.mock.calls[1] as [string, RequestInit])[1].body as string) as { ticket: string };
    expect(사용본문).toEqual({ minutes: 30, exclusive: true, ticket: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/) });
    // 반납은 사용을 시작할 때 실은 번호표로만 VISION 이 받는다 (Devicefarm ADR-068)
    expect(JSON.parse((fetchMock.mock.calls[2] as [string, RequestInit])[1].body as string)).toEqual({ ticket: 사용본문.ticket });
    expect(existsSync('.appium-cli/held')).toBe(false);
    expect(existsSync('.appium-cli/ticket')).toBe(false);
  });

  it('앱이 패키지 이름이면 그 앱이 깔린 빈 폰을 고른다 — --app 이 환경값보다 앞선다', async () => {
    await run(['hold'], { ...env, PLATFORM_APP: 'com.shop.app' });
    await run(['hold', '--app', 'com.other_app.v2'], env);

    expect(주소들()).toEqual([
      'GET http://farm:4723/api/devices?app=com.shop.app',
      'POST http://farm:4723/api/devices/R3/hold',
      'GET http://farm:4723/api/devices?app=com.other_app.v2',
      'POST http://farm:4723/api/devices/R3/hold',
    ]);
  });

  it('그 앱이 깔린 폰 가운데 IDLE 인 폰을 잡는다', async () => {
    fetchMock.mockResolvedValueOnce(답({ devices: [{ serial: 'R1', state: 'OCCUPIED' }, { serial: 'R2', state: 'IDLE' }] }));

    expect(await run(['hold'], { ...env, PLATFORM_APP: 'com.shop.app' })).toMatch(/^폰 R2 잡음/);
  });

  it('그 앱이 깔린 폰이 없으면 · 다 바쁘면 까닭을 나눠 낸다', async () => {
    const 앱env = { ...env, PLATFORM_APP: 'com.shop.app' };
    fetchMock.mockResolvedValueOnce(답({ devices: [] }));
    await expect(run(['hold'], 앱env)).rejects.toThrow('팜에 com.shop.app 이 깔린 폰이 없다');

    fetchMock.mockResolvedValueOnce(답({ devices: [{ serial: 'R3', state: 'OCCUPIED' }] }));
    await expect(run(['hold'], 앱env)).rejects.toThrow('com.shop.app 이 깔린 빈 폰이 없다');

    expect(주소들()).toEqual(['GET http://farm:4723/api/devices?app=com.shop.app', 'GET http://farm:4723/api/devices?app=com.shop.app']);
    expect(existsSync('.appium-cli/held')).toBe(false);
  });

  it('udid 를 주면 목록을 보지 않고 그 폰을 잡는다', async () => {
    await run(['hold', '--udid', 'ZZ', '--minutes', '60'], env);

    expect(주소들()).toEqual(['POST http://farm:4723/api/devices/ZZ/hold']);
  });

  it('팜이 거절하면 이유를 그대로 낸다', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ refused: '남이 잡은 폰' }), { status: 409 }));

    await expect(run(['hold', '--udid', 'ZZ'], env)).rejects.toThrow('HTTP 409 로 답했다: 남이 잡은 폰');
    expect(existsSync('.appium-cli/held')).toBe(false);
  });

  // 같은 계정(test_platform 러너)의 다른 일이 쓰는 폰을 받아 반납 때 끊지 않게 늘 싣는다 (Devicefarm ADR-066)
  it('hold 는 번호를 줘도 · 빈 폰을 골라도 exclusive 를 실어, 같은 계정이 쓰는 폰이면 VISION 의 거절을 그대로 낸다', async () => {
    await run(['hold', '--udid', 'ZZ'], env);
    await run(['hold'], env);
    const 본문들 = (fetchMock.mock.calls as [string, RequestInit][]).filter(([u, i]) => i.method === 'POST' && u.endsWith('/hold')).map(([, i]) => JSON.parse(i.body as string));
    expect(본문들).toEqual([{ minutes: 30, exclusive: true, ticket: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/) }, { minutes: 30, exclusive: true, ticket: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/) }]);
    expect(본문들[0].ticket).not.toBe(본문들[1].ticket);

    rmSync('.appium-cli/held', { force: true });
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ value: { refused: '이미 사용 중입니다(사용 계정 qahub-runner). exclusive 사용 시작은 같은 계정이 사용 중인 디바이스도 내주지 않습니다' } }), { status: 409 }));
    await expect(run(['hold', '--udid', 'ZZ'], env)).rejects.toThrow('HTTP 409 로 답했다: 이미 사용 중입니다(사용 계정 qahub-runner)');
    expect(existsSync('.appium-cli/held')).toBe(false);
  });

  // VISION 이 400 으로 사용 시작을 거절하는 값은 빼고 보낸다 (Devicefarm ADR-065)
  it.each([
    ['환경값 없음', {}, { minutes: 30, exclusive: true }],
    ['둘 다 있음 · 앞뒤 공백', { PLATFORM_APPIUM_REQUESTED_BY: '  김민지 ', PLATFORM_APPIUM_PURPOSE: 'authoring' }, { minutes: 30, exclusive: true, requestedBy: '김민지', purpose: 'authoring' }],
    ['41자는 40자로', { PLATFORM_APPIUM_REQUESTED_BY: '가'.repeat(40) + '나', PLATFORM_APPIUM_PURPOSE: 'run' }, { minutes: 30, exclusive: true, requestedBy: '가'.repeat(40), purpose: 'run' }],
    ['줄바꿈이 있으면 이름만 뺀다', { PLATFORM_APPIUM_REQUESTED_BY: '김\n민지', PLATFORM_APPIUM_PURPOSE: 'run' }, { minutes: 30, exclusive: true, purpose: 'run' }],
    ['보이지 않는 문자도 뺀다', { PLATFORM_APPIUM_REQUESTED_BY: '김​민지' }, { minutes: 30, exclusive: true }],
    ['공백뿐이면 뺀다', { PLATFORM_APPIUM_REQUESTED_BY: '   ' }, { minutes: 30, exclusive: true }],
    ['모르는 purpose 는 뺀다', { PLATFORM_APPIUM_REQUESTED_BY: '김민지', PLATFORM_APPIUM_PURPOSE: 'debug' }, { minutes: 30, exclusive: true, requestedBy: '김민지' }],
  ])('hold 본문에 요청한 사람 · 용도 — %s', async (_, 더, 본문) => {
    await run(['hold', '--udid', 'ZZ'], { ...env, ...더 });

    expect(JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string)).toEqual({ ...본문, ticket: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/) });
  });

  it('release 는 환경값 번호가 아니라 잡은 기록의 폰을 놓는다 · --udid 로 직접 주면 번호표 없이 보내고 잡아 둔 기록은 남긴다', async () => {
    await expect(run(['release'], { ...env, PLATFORM_DEVICE_UDID: 'ZZ' })).rejects.toThrow('ZZ 을 잡은 기록이 없어 놓지 않는다');
    expect(fetchMock).not.toHaveBeenCalled();

    await run(['hold', '--udid', 'R1'], env);
    expect(await run(['release'], { ...env, PLATFORM_DEVICE_UDID: 'ZZ' })).toBe('폰 R1 놓음 — 팜이 깐 앱 · 앱 데이터를 정리한다');
    fetchMock.mockClear();

    await run(['hold', '--udid', 'R3'], env);
    await run(['release', '--udid', 'ZZ'], env);
    const 반납 = (fetchMock.mock.calls as [string, RequestInit][]).find(([u, i]) => i.method === 'DELETE' && u.endsWith('/ZZ/hold'))!;
    expect(반납[1].body).toBeUndefined();
    expect(readFileSync('.appium-cli/held', 'utf8')).toBe('R3');
    expect(existsSync('.appium-cli/ticket')).toBe(true);
  });

  it('잡은 기록의 번호표로 보낸 반납을 VISION 이 409 로 거절하면 풀린 기록을 지운다', async () => {
    await run(['hold', '--udid', 'R3'], env);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ refused: '번호표가 다릅니다. 이 사용을 시작한 요청의 번호표로만 반납 · 연장합니다' }), { status: 409 }));

    await expect(run(['release'], env)).rejects.toThrow('번호표가 다릅니다. 이 사용을 시작한 요청의 번호표로만 반납 · 연장합니다. 할당이 이미 풀려 잡은 기록을 지웠다');
    expect(existsSync('.appium-cli/held')).toBe(false);
    expect(existsSync('.appium-cli/ticket')).toBe(false);
  });

  it('0.19.0 전에 잡아 번호표 파일이 없는 기록은 번호표 없이 놓는다', async () => {
    mkdirSync('.appium-cli', { recursive: true });
    writeFileSync('.appium-cli/held', 'R3');
    await run(['release'], env);

    expect((fetchMock.mock.calls[0] as [string, RequestInit])[1].body).toBeUndefined();
    expect(existsSync('.appium-cli/held')).toBe(false);
  });

  it('잡는 시간은 30 · 60 · 120 분만 받는다', async () => {
    await expect(run(['hold', '--minutes', '45'], env)).rejects.toThrow('30 · 60 · 120');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('logcat', () => {
  const 줄 = (message: string): { timestamp: number; level: string; message: string } => ({ timestamp: 0, level: 'ALL', message });
  const 쌓인줄 = [줄('10-20 10:00:00.000  1  1 I Boot: 옛 줄')];
  const 새줄 = [
    줄('10-20 10:07:55.318 18524 18524 I okhttp.OkHttpClient: --> GET https://api.shop/v1/items?token=abc&q=신발'),
    줄('10-20 10:07:55.500 18524 18524 I okhttp.OkHttpClient: <-- 200 OK https://api.shop/v1/items (182ms)'),
    줄('10-20 10:07:56.001 18524 18524 D Touch: tap'),
    줄('10-20 10:07:56.100 18524 18524 I okhttp.OkHttpClient: --> POST https://api.shop/v1/cart#frag'),
  ];
  // se/log 를 부를 때마다 앞에서 하나씩 준다
  function 로그답(...차례: unknown[][]): void {
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.endsWith('/se/log') ? 답(차례.shift() ?? []) : 기본(url, init)));
  }

  it('logs 첫 호출은 쌓인 줄을 버리고, 다음부터 새 줄을 그대로 낸다', async () => {
    로그답(쌓인줄, 새줄, []);

    expect(await run(['-s=probe', 'logs'], env)).toBe('쌓인 줄 1개를 버렸다 — 다음 logs 부터 새 줄만 낸다');
    expect((await run(['-s=probe', 'logs'], env)).split('\n')).toEqual(새줄.map((e) => e.message));
    expect(await run(['-s=probe', 'logs'], env)).toBe('새 줄 없음');

    expect(부른길()).toEqual(Array(3).fill('POST /session/s-1/se/log'));
    expect(JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string)).toEqual({ type: 'logcat' });
  });

  it('logs --grep 은 /식/i 꼴로 거른다', async () => {
    로그답(쌓인줄, 새줄);
    await run(['-s=probe', 'logs'], env);

    expect(await run(['-s=probe', 'logs', '--grep', '/TOUCH/i'], env)).toBe('10-20 10:07:56.001 18524 18524 D Touch: tap');
  });

  it('logs --api 는 OkHttp 요청 줄만 METHOD URL 로, 물음표 · # 뒤는 지운다', async () => {
    로그답(쌓인줄, 새줄);
    await run(['-s=probe', 'logs'], env);

    expect(await run(['-s=probe', 'logs', '--api'], env)).toBe('GET https://api.shop/v1/items\nPOST https://api.shop/v1/cart');
  });

  it('--api-pattern 으로 꼴을 바꾸고, 모임이 둘이 아니면 Appium 을 부르기 전에 던진다', async () => {
    로그답(쌓인줄, [줄('10-20 10:07:57.000 1 1 I Net: req PUT https://api.shop/v1/me?x=1')]);
    await run(['-s=probe', 'logs'], env);
    fetchMock.mockClear();

    await expect(run(['-s=probe', 'logs', '--api-pattern', 'req (\\w+)'], env)).rejects.toThrow('모임 둘');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await run(['-s=probe', 'logs', '--api-pattern', 'req (\\w+) (\\S+)'], env)).toBe('PUT https://api.shop/v1/me');
  });

  it('apis --file 은 팜 logcat 파일에서 [{method, url, at}] 를 낸다', async () => {
    const { writeFile } = await import('node:fs/promises');
    await writeFile('logcat.txt', `${새줄.map((e) => e.message).join('\r\n')}\n`);

    expect(JSON.parse(await run(['apis', '--file', 'logcat.txt'], env))).toEqual([
      { method: 'GET', url: 'https://api.shop/v1/items', at: '10-20 10:07:55.318' },
      { method: 'POST', url: 'https://api.shop/v1/cart', at: '10-20 10:07:56.100' },
    ]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('내보낸 apiLines 는 apis --file 과 같은 값을 낸다', async () => {
    const { writeFile } = await import('node:fs/promises');
    await writeFile('logcat.txt', 새줄.map((e) => e.message).join('\n'));

    expect(입구.apiLines(새줄.map((e) => e.message))).toEqual(JSON.parse(await run(['apis', '--file', 'logcat.txt'], env)));
  });

  it('라이브러리는 screenKey · parseSource · apiLines · farmArtifacts 만 낸다', () => {
    expect(Object.keys(입구).sort()).toEqual(['apiLines', 'farmArtifacts', 'parseSource', 'screenKey']);
  });

  it('apis --session-id 는 CLI session 파일 없이 남의 session 을 읽고 쌓인 줄도 버리지 않는다', async () => {
    로그답(새줄);

    const out = JSON.parse(await run(['apis', '--session-id', 'kit-7'], env)) as { url: string }[];

    expect(out.map((a) => a.url)).toEqual(['https://api.shop/v1/items', 'https://api.shop/v1/cart']);
    expect(부른길()).toEqual(['POST /session/kit-7/se/log']);
  });

  it('apis 에 읽을 곳이 없으면 던진다', async () => {
    await expect(run(['apis'], env)).rejects.toThrow('--session-id <id> 나 --file');
  });
});

describe('attach', () => {
  it('POST /session 없이 남의 session 화면을 찍고 붙음 표시를 남긴다', async () => {
    const out = await run(['-s=kit', 'attach', 'kit-7'], env);

    expect(out).toMatch(/^session kit 붙음 \(kit-7\)\n- Snapshot: \.appium-cli\/screen-\d+\.txt$/);
    expect(부른길()).toEqual(['GET /session/kit-7/context', 'GET /session/kit-7/source']);
    expect(JSON.parse(readFileSync('.appium-cli/kit.json', 'utf8'))).toMatchObject({ sessionId: 'kit-7', 붙음: true });
  });

  it('같은 이름 session 이 있으면 거절하고 Appium 을 안 부른다', async () => {
    await expect(run(['-s=probe', 'attach', 'kit-7'], env)).rejects.toThrow('session probe 이 이미 열려 있다');
    expect(부른길()).toEqual([]);
  });

  it('끝난 session 이면 까닭을 내고 파일을 안 남긴다', async () => {
    // 맥락 묻기도 · 화면 읽기도 끝난 session 이라 실패한다 — 맥락 실패는 네이티브로 보고 넘긴다
    fetchMock.mockResolvedValueOnce(답({ error: 'invalid session id', message: 'gone' }, 404));
    fetchMock.mockResolvedValueOnce(답({ error: 'invalid session id', message: 'gone' }, 404));

    await expect(run(['-s=kit', 'attach', 'kit-7'], env)).rejects.toThrow('session kit-7 에 못 붙었다 — Appium 이 HTTP 404 로 답했다: gone — 이미 끝난 session 이다');
    expect(existsSync('.appium-cli/kit.json')).toBe(false);
  });

  it('close 는 남의 session 을 DELETE 하지 않고 파일만 지운다 (.last 도 안 적는다)', async () => {
    await run(['-s=kit', 'attach', 'kit-7'], env);
    fetchMock.mockClear();

    expect(await run(['-s=kit', 'close'], env)).toBe('session kit 떼어냄 — kit-7 는 열어 둔다(남의 session)');
    expect(부른길()).toEqual([]);
    expect(existsSync('.appium-cli/kit.json')).toBe(false);
    expect(existsSync('.appium-cli/kit.last')).toBe(false);
  });

  it('logs · crawl 은 --force 없이 거절한다 — logcat 을 가로채지 않게', async () => {
    await run(['-s=kit', 'attach', 'kit-7'], env);
    fetchMock.mockClear();

    await expect(run(['-s=kit', 'logs'], env)).rejects.toThrow('--force');
    await expect(run(['-s=kit', 'crawl'], env)).rejects.toThrow('앱도 다시 띄운다');
    expect(부른길()).toEqual([]);
    fetchMock.mockResolvedValueOnce(답('NATIVE_APP')).mockResolvedValueOnce(답([]));
    expect(await run(['-s=kit', 'logs', '--force'], env)).toBe('쌓인 줄 0개를 버렸다 — 다음 logs 부터 새 줄만 낸다');
    expect(부른길()).toEqual(['GET /session/kit-7/context', 'POST /session/kit-7/se/log']);
  });
});

describe('background · deeplink · screen-off-on · reinstall', () => {
  const 보낸 = (): { script: string; args: Record<string, unknown>[] }[] =>
    (fetchMock.mock.calls as [string, RequestInit][]).filter(([u]) => u.endsWith('/execute/sync')).map(([, init]) => JSON.parse(init.body as string));
  const 첫줄 = (out: string): string => out.split('\n')[0]!;
  async function 꾸러미로연다(app?: string): Promise<void> {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockResolvedValueOnce(답({ sessionId: 's-2', capabilities: { appPackage: 'com.shop' } }));
    await run(['-s=probe', 'open', ...(app === undefined ? [] : ['--app', app])], env);
    fetchMock.mockClear();
  }

  it('background 는 backgroundApp 에 초를 싣고 뒤로보냈다오기 코드와 새 화면을 준다 — 1~600 초가 아니면 보내지 않는다', async () => {
    const out = await run(['-s=probe', 'background', '5'], env);
    expect(보낸()).toEqual([{ script: 'mobile: backgroundApp', args: [{ seconds: 5 }] }]);
    expect(첫줄(out)).toBe('Ran: await 뒤로보냈다오기(driver, 5)');
    expect(out).toMatch(/\n- Snapshot: /);
    fetchMock.mockClear();
    for (const 틀림 of [[], ['0'], ['1.5'], ['601'], ['abc']]) await expect(run(['-s=probe', 'background', ...틀림], env)).rejects.toThrow('background 는 1~600 초다');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deeplink 는 시험 대상 앱 꾸러미를 실어 deepLink 를 보내고 딥링크열기 코드를 준다 — 주소가 아니면 보내지 않는다', async () => {
    await 꾸러미로연다();
    const out = await run(['-s=probe', 'deeplink', "shop://product/7?ref='a'"], env);
    expect(보낸()).toEqual([{ script: 'mobile: deepLink', args: [{ url: "shop://product/7?ref='a'", package: 'com.shop' }] }]);
    expect(첫줄(out)).toBe("Ran: await 딥링크열기(driver, 'shop://product/7?ref=\\'a\\'')");
    fetchMock.mockClear();
    for (const 틀림 of [[], ['product/7']]) await expect(run(['-s=probe', 'deeplink', ...틀림], env)).rejects.toThrow('deeplink 에 주소');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('screen-off-on 은 lock 뒤 unlock 을 보내고 화면껐다켜기 코드를 준다', async () => {
    expect(첫줄(await run(['-s=probe', 'screen-off-on'], env))).toBe('Ran: await 화면껐다켜기(driver)');
    expect(보낸().map((x) => x.script)).toEqual(['mobile: lock', 'mobile: unlock']);
  });

  it('reinstall 은 시험 대상 앱을 지우고 open 의 앱 파일을 깐 뒤 띄우고 앱다시깔기 코드를 준다', async () => {
    await 꾸러미로연다();
    expect(첫줄(await run(['-s=probe', 'reinstall'], env))).toBe('Ran: await 앱다시깔기(driver)');
    expect(보낸()).toEqual([
      { script: 'mobile: removeApp', args: [{ appId: 'com.shop' }] },
      { script: 'mobile: installApp', args: [{ appPath: '/apk/dev.apk' }] },
      { script: 'mobile: activateApp', args: [{ appId: 'com.shop' }] },
    ]);
  });

  it('reinstall 은 패키지 이름으로 연 스토어 앱 · 꾸러미를 모르는 session 에서 지우지 않고 던진다 · 붙은 session 은 --force', async () => {
    await 꾸러미로연다('com.shop');
    await expect(run(['-s=probe', 'reinstall'], env)).rejects.toThrow('패키지 이름으로 연 스토어 앱은 지우지 않는다');
    await expect(run(['-s=probe', 'background', '3'], env)).resolves.toMatch(/^Ran: /);
    fetchMock.mockClear();
    await run(['-s=kit', 'attach', 'kit-7'], env);
    fetchMock.mockClear();
    await expect(run(['-s=kit', 'reinstall'], env)).rejects.toThrow('케이스가 쓰는 앱을 지우고 다시 깐다');
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(run(['-s=kit', 'reinstall', '--force'], env)).rejects.toThrow('시험 대상 앱 꾸러미를 모른다');
    expect(보낸()).toEqual([]);
  });
});

describe('app · record', () => {
  const 실행들 = (): unknown[] =>
    (fetchMock.mock.calls as [string, RequestInit][]).filter(([u]) => u.endsWith('/execute/sync')).map(([, i]) => JSON.parse(i.body as string) as unknown);
  // session 답에 UiAutomator2 처럼 appPackage · appActivity 를 싣고 --cap 으로 intent 인자를 보낸 session
  async function 인텐트로연다(인자: string): Promise<void> {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockResolvedValueOnce(답({ sessionId: 's-2', capabilities: { appPackage: 'com.shop', appActivity: '.MainActivity' } }));
    await run(['-s=probe', 'open', '--cap', `appium:optionalIntentArguments=${인자}`], env);
    fetchMock.mockClear();
  }

  it('app clear 는 앱 데이터를 지운 뒤 open 의 intent 인자를 mobile: startActivity extras 로 다시 싣고 새 화면을 찍는다', async () => {
    await 인텐트로연다("--es server http://host:3002 --ez debug true --esn none --es name 'a b'");
    expect(JSON.parse(readFileSync('.appium-cli/probe.json', 'utf8')).앱).toEqual({
      app: '/apk/dev.apk',
      appPackage: 'com.shop',
      appActivity: '.MainActivity',
      optionalIntentArguments: "--es server http://host:3002 --ez debug true --esn none --es name 'a b'",
    });

    const out = await run(['-s=probe', 'app', 'clear'], env);

    const 띄움 = { component: 'com.shop/.MainActivity', extras: [['s', 'server', 'http://host:3002'], ['z', 'debug', 'true'], ['sn', 'none'], ['s', 'name', 'a b']] };
    expect(실행들()).toEqual([
      { script: 'mobile: clearApp', args: [{ appId: 'com.shop' }] },
      { script: 'mobile: startActivity', args: [띄움] },
    ]);
    expect(부른길().at(-1)).toBe('GET /session/s-2/source');
    expect(out.split('\n').slice(0, 2)).toEqual([
      "Ran: await driver.execute('mobile: clearApp', { appId: 'com.shop' })",
      `Ran: await driver.execute('mobile: startActivity', ${JSON.stringify(띄움)})`,
    ]);
    expect(out).toMatch(/\n- Snapshot: /);
  });

  it('app restart 는 intent 인자가 없으면 지금 앱 꾸러미로 terminateApp · activateApp 한다', async () => {
    const out = await run(['-s=probe', 'app', 'restart'], env);

    expect(부른길()).toEqual([
      'GET /session/s-1/appium/device/current_package',
      'POST /session/s-1/execute/sync',
      'POST /session/s-1/execute/sync',
      'GET /session/s-1/source',
    ]);
    expect(실행들()).toEqual([
      { script: 'mobile: terminateApp', args: [{ appId: 'com.shop' }] },
      { script: 'mobile: activateApp', args: [{ appId: 'com.shop' }] },
    ]);
    expect(out.split('\n')[0]).toBe("Ran: await 앱다시켜기(driver, 'com.shop')");
    expect(out.split('\n')[1]).toMatch(/^- Snapshot: /);
  });

  it('intent 인자가 글뿐이면 restart 는 인자로켜기, clear 는 앱비우기 에 { 이름: 값 } 을 싣는다 — 인자가 없으면 앱비우기(driver)', async () => {
    await 인텐트로연다("--es server http://host:3002 --es 'user-id' 7");
    const 띄움 = { component: 'com.shop/.MainActivity', extras: [['s', 'server', 'http://host:3002'], ['s', 'user-id', '7']] };

    expect((await run(['-s=probe', 'app', 'restart'], env)).split('\n')[0]).toBe("Ran: await 인자로켜기(driver, { server: 'http://host:3002', 'user-id': '7' })");
    expect(실행들()).toEqual([
      { script: 'mobile: terminateApp', args: [{ appId: 'com.shop' }] },
      { script: 'mobile: startActivity', args: [띄움] },
    ]);
    fetchMock.mockClear();
    expect((await run(['-s=probe', 'app', 'clear'], env)).split('\n')[0]).toBe("Ran: await 앱비우기(driver, { server: 'http://host:3002', 'user-id': '7' })");
    expect(실행들()).toEqual([
      { script: 'mobile: clearApp', args: [{ appId: 'com.shop' }] },
      { script: 'mobile: startActivity', args: [띄움] },
    ]);

    await run(['-s=probe', 'close'], env);
    fetchMock.mockResolvedValueOnce(답({ sessionId: 's-3', capabilities: { appPackage: 'com.shop' } }));
    await run(['-s=probe', 'open'], env);
    fetchMock.mockClear();
    expect((await run(['-s=probe', 'app', 'clear'], env)).split('\n')[0]).toBe('Ran: await 앱비우기(driver)');
    expect(실행들()).toEqual([
      { script: 'mobile: clearApp', args: [{ appId: 'com.shop' }] },
      { script: 'mobile: activateApp', args: [{ appId: 'com.shop' }] },
    ]);
  });

  it('패키지 이름으로 연 session 은 드라이버가 appActivity 에 꾸러미를 붙여 준다. component 에 꾸러미를 또 붙이지 않는다', async () => {
    await run(['-s=probe', 'close'], env);
    fetchMock.mockResolvedValueOnce(답({ sessionId: 's-4', capabilities: { appPackage: 'io.appium.android.apis', appActivity: 'io.appium.android.apis/.ApiDemos' } }));
    await run(['-s=probe', 'open', '--app', 'io.appium.android.apis', '--cap', 'appium:optionalIntentArguments=--es io.appium.android.apis.Path Views'], env);
    fetchMock.mockClear();

    await run(['-s=probe', 'app', 'restart'], env);

    expect(실행들().at(-1)).toEqual({
      script: 'mobile: startActivity',
      args: [{ component: 'io.appium.android.apis/.ApiDemos', extras: [['s', 'io.appium.android.apis.Path', 'Views']] }],
    });
  });

  it('못 옮기는 intent 인자 · 모르는 하위 명령은 앱을 건드리기 전에 던진다', async () => {
    await 인텐트로연다('--activity-clear-top --es server http://host:3002');

    await expect(run(['-s=probe', 'app', 'clear'], env)).rejects.toThrow('「--activity-clear-top --es server http://host:3002」 를 mobile: startActivity extras 로 못 옮긴다');
    await expect(run(['-s=probe', 'app', 'stop'], env)).rejects.toThrow('app 은 restart · clear · front · launch 다');
    expect(실행들()).toEqual([]);
  });

  it('app launch 는 앱을 비우지 않고 그 activity 를 -- 뒤 intent 인자로 띄우고, Ran 줄에서 글 · 주소 extras 값을 가린다', async () => {
    const out = await run(['-s=probe', 'app', 'launch', '.QaLoginActivity', '--', '--es', 'server', 'https://m.example', '--es', 'token', 'tok-SECRET', '--esn', 'none', '--ei', 'retry', '5', '--eu', 'cb', 'app://cb?code=1'], env);

    const extras = [['s', 'server', 'https://m.example'], ['s', 'token', 'tok-SECRET'], ['sn', 'none'], ['i', 'retry', '5'], ['u', 'cb', 'app://cb?code=1']];
    expect(실행들()).toEqual([{ script: 'mobile: startActivity', args: [{ component: 'com.shop/.QaLoginActivity', extras }] }]);
    const 가린것 = [['s', 'server', '***'], ['s', 'token', '***'], ['sn', 'none'], ['i', 'retry', '5'], ['u', 'cb', '***']];
    expect(out.split('\n')[0]).toBe(`Ran: await driver.execute('mobile: startActivity', ${JSON.stringify({ component: 'com.shop/.QaLoginActivity', extras: 가린것 })})`);
    expect(out).not.toContain('tok-SECRET');
    expect(out).toMatch(/\n- Snapshot: /);
  });

  it('app launch 가 실패하면 Appium 오류에 실린 extras 값을 날 값 · 셸 이스케이프 · JSON 이스케이프까지 가리고, 짧은 값 · 숫자는 둔다', async () => {
    fetchMock.mockImplementationOnce(async () => 답('com.shop'));
    fetchMock.mockImplementationOnce(async () =>
      답({ error: 'unknown error', message: 'am start -n com.shop/.QaLoginActivity --es token tok-SECRET-long --es t tok-SECRET --es q a\\&b\\"c --es k abc --ei n 500 {"q":"a&b\\"c"} exited 1' }, 500),
    );
    await expect(
      run(['-s=probe', 'app', 'launch', '.QaLoginActivity', '--', '--es', 'token', 'tok-SECRET-long', '--es', 't', 'tok-SECRET', '--es', 'q', 'a&b"c', '--es', 'k', 'abc', '--ei', 'n', '500'], env),
    ).rejects.toThrow('Appium 이 HTTP 500 로 답했다: am start -n com.shop/.QaLoginActivity --es token *** --es t *** --es q *** --es k abc --ei n 500 {"q":"***"} exited 1');
  });

  it('app launch 의 틀린 인자는 값을 싣지 않고 Appium 을 부르기 전에 던지고, 붙은 session 은 꾸러미를 몰라 거절한다', async () => {

    fetchMock.mockClear();
    await expect(run(['-s=probe', 'app', 'launch', '.QaLoginActivity', '--', '--bad', 'token', 'tok-SECRET'], env)).rejects.toThrow(/^app launch 의 intent 인자는 [^]*값은 오류에 안 싣는다\)$/);
    await expect(run(['-s=probe', 'app', 'launch', '--', '--es', 'token', 'tok-SECRET'], env)).rejects.toThrow('app launch 에 activity 가 필요하다');
    await expect(run(['-s=probe', 'app', 'launch', 'com.shop/.QaLoginActivity'], env)).rejects.toThrow('activity 에는 꾸러미를 붙이지 않는다');
    expect(fetchMock).not.toHaveBeenCalled();

    await run(['-s=kit', 'attach', 'kit-7'], env);
    fetchMock.mockClear();
    await expect(run(['-s=kit', 'app', 'launch', '.QaLoginActivity', '--force'], env)).rejects.toThrow('시험 대상 앱 꾸러미를 모른다');
    expect(실행들()).toEqual([]);
  });

  it('붙은 session 은 --force 없이 거절한다', async () => {
    await run(['-s=kit', 'attach', 'kit-7'], env);
    fetchMock.mockClear();

    await expect(run(['-s=kit', 'app', 'clear'], env)).rejects.toThrow('케이스가 쓰는 앱을 다시 띄운다');
    expect(부른길()).toEqual([]);
    await run(['-s=kit', 'app', 'restart', '--force'], env);
    expect(실행들()).toHaveLength(2);
  });

  it('record start · stop 은 녹화 주소를 부르고 받은 base64 를 mp4 로 쓴다', async () => {
    expect(await run(['-s=probe', 'record', 'start'], env)).toBe('녹화 시작 — 끝나면 record stop [--out <파일.mp4>]');
    fetchMock.mockResolvedValueOnce(답(Buffer.from('mp4!').toString('base64')));
    expect(await run(['-s=probe', 'record', 'stop', '--out', 'v.mp4'], env)).toBe('- Video: v.mp4');

    expect(부른길()).toEqual(['POST /session/s-1/appium/start_recording_screen', 'POST /session/s-1/appium/stop_recording_screen']);
    expect(readFileSync('v.mp4', 'utf8')).toBe('mp4!');
    fetchMock.mockResolvedValueOnce(답(''));
    await expect(run(['-s=probe', 'record', 'stop'], env)).rejects.toThrow('받은 영상이 비었다');
  });
});

describe('팜 산출물', () => {
  const 영상 = Buffer.from([0x00, 0xff, 0x1a, 0x45, 0xdf, 0xa3, 0x0d, 0x0a]);
  const 목록 = (sid: string, ready = true, files = [
    { name: 'logcat.txt', bytes: 11, url: `/wd/hub/api/sessions/${sid}/artifacts/logcat.txt` },
    { name: 'video-1.mp4', bytes: 영상.length, url: `/wd/hub/api/sessions/${sid}/artifacts/video-1.mp4` },
  ]): Response => 답({ sessionId: sid, ready, files: ready ? files : [], errors: [] });
  // 목록을 부를 때마다 앞에서 하나씩 준다 — 실측 팜 답 꼴(files[].url 은 팜 원점 기준 경로)
  function 산출물답(...차례: Response[]): void {
    const 기본 = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url.endsWith('/artifacts')) return 차례.shift()!;
      if (url.endsWith('/logcat.txt')) return new Response('줄 하나\n');
      if (url.endsWith('/video-1.mp4')) return new Response(영상);
      return 기본(url, init);
    });
  }
  const 주소들 = (): string[] => (fetchMock.mock.calls as [string, RequestInit][]).map(([u]) => u);

  it('session 번호를 주면 목록을 읽고 파일마다 같은 인증 머리로 받아 한 줄씩 낸다', async () => {
    산출물답(목록('kit-7'));

    const out = await run(['artifacts', 'kit-7', '--out', 'got'], { ...env, PLATFORM_APPIUM_TOKEN: 'pat_x' });

    expect(out).toBe('- logcat.txt 11 bytes: got/logcat.txt\n- video-1.mp4 8 bytes: got/video-1.mp4');
    expect(주소들()).toEqual([
      'http://farm:4723/wd/hub/api/sessions/kit-7/artifacts',
      'http://farm:4723/wd/hub/api/sessions/kit-7/artifacts/logcat.txt',
      'http://farm:4723/wd/hub/api/sessions/kit-7/artifacts/video-1.mp4',
    ]);
    for (const [, init] of fetchMock.mock.calls as [string, RequestInit][]) expect((init.headers as Record<string, string>).Authorization).toBe('Bearer pat_x');
    expect(readFileSync('got/video-1.mp4').equals(영상)).toBe(true);
    expect(readFileSync('got/logcat.txt', 'utf8')).toBe('줄 하나\n');
  });

  it('번호가 없으면 이 이름으로 마지막에 close 한 session 을 기본 폴더에 받는다', async () => {
    await expect(run(['-s=probe', 'artifacts'], env)).rejects.toThrow('close 를 먼저 한다');
    await run(['-s=probe', 'close'], env);
    산출물답(목록('s-1'));
    fetchMock.mockClear();

    const out = await run(['-s=probe', 'artifacts'], env);

    expect(out.split('\n')[0]).toBe('- logcat.txt 11 bytes: .appium-cli/artifacts/s-1/logcat.txt');
    expect(주소들()[0]).toBe('http://farm:4723/wd/hub/api/sessions/s-1/artifacts');
    expect(await run(['list'], env)).toBe('열린 session 이 없다');
  });

  it('팜이 아직 만드는 중(ready:false)이면 다시 보고, 시간이 지나면 까닭을 붙여 던진다', async () => {
    가라앉기.산출물_ms = 1000;
    산출물답(목록('kit-7', false), 목록('kit-7', false), 목록('kit-7'));
    expect(await run(['artifacts', 'kit-7'], env)).toMatch(/^- logcat\.txt/);
    expect(주소들().filter((u) => u.endsWith('/artifacts'))).toHaveLength(3);

    가라앉기.산출물_ms = 0;
    산출물답(목록('kit-7', false));
    await expect(run(['artifacts', 'kit-7'], env)).rejects.toThrow('ready:false');
  });

  it('폴더 밖으로 나가는 파일 이름이면 아무것도 받지 않고 던진다', async () => {
    산출물답(목록('kit-7', true, [
      { name: 'logcat.txt', bytes: 11, url: '/wd/hub/api/sessions/kit-7/artifacts/logcat.txt' },
      { name: '../evil.sh', bytes: 1, url: '/x' },
    ]));

    await expect(run(['artifacts', 'kit-7', '--out', 'got'], env)).rejects.toThrow('파일 이름을 쓸 수 없다: "../evil.sh"');
    expect(주소들()).toHaveLength(1);
    expect(existsSync('got/logcat.txt')).toBe(false);
  });

  it('farmArtifacts 는 CLI 와 같은 길로 받고 팜 오류도 돌려준다', async () => {
    산출물답(답({ sessionId: 'kit-7', ready: true, files: [{ name: 'video-1.mp4', bytes: 8, url: '/wd/hub/api/sessions/kit-7/artifacts/video-1.mp4' }], errors: ['logcat 없음'] }));

    const r = await 입구.farmArtifacts('http://farm:4723/wd/hub', 'kit-7', 'lib', { token: 'pat_y' });

    expect(r).toEqual({ files: [{ name: 'video-1.mp4', bytes: 8, path: 'lib/video-1.mp4' }], errors: ['logcat 없음'] });
    expect(((fetchMock.mock.calls[1] as [string, RequestInit])[1].headers as Record<string, string>).Authorization).toBe('Bearer pat_y');
  });
});

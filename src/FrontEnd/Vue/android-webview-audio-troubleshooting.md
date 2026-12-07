---
title: Android WebView 录音失败排查：安全上下文、权限与本地代理
date: 2026-12-07
category:
  - Front End
  - Vue
tag:
  - Android
  - WebView
---

# Android WebView 录音失败排查：安全上下文、权限与本地代理

最近在一个安卓应用里接入数字人页面，遇到了一个问题：页面能打开，点击说话时却提示麦克风权限异常。

<!-- more -->

最开始看到这个提示，我以为是安卓应用没有申请录音权限。但检查之后发现，应用里已经声明了 `RECORD_AUDIO`，也处理了 WebView 的权限请求。问题不只是少了一个权限，而是页面的访问地址和接口地址都有问题。

## 一、申请了权限，为什么还是不能录音？

数字人服务运行在局域网电脑上，安卓应用通过类似下面的地址打开页面：

```text
http://192.168.1.100:8888/static/MiniLive.html
```

页面录音用的是浏览器的 `getUserMedia()` 接口。这个接口一般要求页面处于**安全上下文**，例如 HTTPS 页面或 `localhost` 页面；普通的局域网 HTTP 地址通常不满足这个条件。

也就是说，即使安卓应用已经拿到了录音权限，网页所在的环境不符合要求，页面仍然可能无法调用麦克风，甚至连 `navigator.mediaDevices` 都拿不到。

这一点可以在页面控制台里简单检查：

```javascript
console.log("页面地址：", location.href);
console.log("安全上下文：", window.isSecureContext);
console.log("媒体设备接口：", navigator.mediaDevices);
```

如果 `isSecureContext` 是 `false`，就应该先检查页面是通过什么地址打开的，而不是只盯着安卓权限设置。

这里也要注意：**安全上下文不等于已经获得麦克风权限**。它只是网页能够申请录音的前提之一，用户授权和 WebView 的权限处理仍然需要分别检查。[MDN：getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## 二、手机上的 localhost，不是电脑上的 localhost

排查录音问题时，还发现页面里的对话接口写成了：

```text
http://localhost:8888/eb_stream
```

数字人服务是在电脑上启动的。在电脑浏览器中打开页面时，这个地址指向电脑自己，自然可以访问。

但同一个页面放到手机里，`localhost` 指向的就变成了**手机自己**，而不是运行数字人服务的电脑。即使录音成功，后续请求也可能发错地方。

所以这次其实有两个独立的问题：

1. 页面通过局域网 HTTP 打开，可能无法使用录音接口。
2. 页面请求 `localhost` 时，请求指向了手机，而不是服务端电脑。

这两个问题很容易混在一起：页面上看到的都是“不能说话”，背后原因却不一样。

## 三、这次是怎么处理的？

项目里的处理方式是在安卓应用内部增加一个本地代理，让 WebView 先访问手机自己的本地地址，再由代理把请求转发给局域网中的数字人服务：

```text
WebView 页面
    ↓
手机本地 localhost
    ↓
应用内代理
    ↓
局域网中的数字人服务
```

调整后，页面从应用提供的本地地址打开：

```text
http://localhost:8888/static/MiniLive.html
```

页面向本地接口发出的请求，也由应用内代理转发到电脑上的服务。这样一来，页面有了本地安全上下文，请求也能到达真正的服务端。

代理只监听本机回环地址，WebView 的麦克风授权也只针对指定的本地来源和录音权限，不应该把所有网页请求的权限一股脑放行。Android 官方文档也建议只授予明确需要的资源。[Android：PermissionRequest](https://developer.android.com/reference/android/webkit/PermissionRequest)

这里还有一个容易忽略的地方：本地代理只解决“手机页面到手机代理”这一段的访问方式。**代理到局域网服务如果仍然使用 HTTP，数据在局域网传输时仍未加密**；涉及敏感语音数据时，应该进一步考虑 HTTPS 和访问控制。

## 四、安卓权限还要检查什么？

页面换成本地地址后，也不能直接跳过权限检查。这个场景至少要看三层：

- **网页环境**：页面是否处于安全上下文，是否能够调用 `getUserMedia()`。
- **安卓系统**：应用是否声明并获得了 `RECORD_AUDIO` 运行时权限。
- **WebView**：应用是否在 `WebChromeClient.onPermissionRequest()` 中正确处理网页的录音请求，并限制可信来源。

其中任何一层没处理好，都可能导致页面无法录音。WebView 如果没有处理权限请求，默认会拒绝该请求。[Android：WebChromeClient](https://developer.android.com/reference/android/webkit/WebChromeClient)

## 五、最后验证了哪些？

这次调整后，我做了几项模拟测试：

- 页面通过本地地址打开后，可以取得模拟麦克风的音轨。
- 页面录音后，能够向同源接口提交音频请求。
- 本地代理能够转发请求，并接收流式响应。

但这还不等于整个数字人功能已经在手机上验证完成。**当时手机没有连接到电脑，因此没有完成真机录音和完整对话测试。** 实际使用时，仍需要在目标手机或设备上检查麦克风授权、录音、网络连接和数字人响应。

## 总结

这次问题让我重新理清了一件事：在安卓 WebView 里，网页能不能录音，不是只看应用有没有申请权限。

页面的访问方式、WebView 对网页权限的处理，以及接口里的 `localhost` 究竟指向哪台设备，都可能影响最终结果。遇到“权限已经开了，但还是不能说话”时，把这几层拆开检查，通常比反复修改权限配置更容易找到原因。

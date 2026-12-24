# Website

This website is built using [Docusaurus 2](https://docusaurus.io/), a modern static website generator.

### Installation

```
$ yarn
```

### Local Development

```
$ yarn start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

### Build

```
$ yarn build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

### Deployment

Using SSH:

```
$ USE_SSH=true yarn deploy
```

Not using SSH:

```
$ GIT_USER=<Your GitHub username> yarn deploy
```

If you are using GitHub pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.

## 一時ファイル共有

```sh
npm run share -- "/path/to/渡すファイル.zip"
```

アップロードが完了すると `https://kyoh86.dev/share/…/ファイル名` が表示されます。
リンクを知っている人は、アップロード完了から7日間ダウンロードできます。途中からの再開にも対応しています。
期限後は Pages Function が 404 を返し、R2 のライフサイクルルールがファイルを削除します。

現在ダウンロードできる共有 URL は、次のコマンドで1行ずつ表示できます。以前この端末以外からアップロードした分も対象です。

```sh
npm run --silent share:list
```

期限前に共有を終了するには、一覧から URL を1本コピーして指定します。ファイルは R2 から削除され、以後その URL へのアクセスは 404 になります。

```sh
npm run share:delete -- '一覧からコピーしたURL'
```

アップロード・一覧・削除には AWS CLI の `kyoh86-share` プロファイルを使います。別の端末で使うときは、
非公開 R2 バケット `kyoh86-dev-share` の Object Read & Write キーを
`aws configure --profile kyoh86-share` で設定してください。
AWS CLI は大きなファイルをマルチパートで R2 に直接アップロードします。
配信には Cloudflare Pages プロジェクト `kyoh86-dev` の本番 R2 バインディング `SHARED_FILES` を使います。

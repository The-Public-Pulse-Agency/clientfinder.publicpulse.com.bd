/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: "clientfinderbd",
      removal: input?.stage === "production" ? "retain" : "remove",
      home: "aws",
      providers: {
        aws: { region: "ap-southeast-1" },
      },
    };
  },

  async run() {
    const fs = await import("node:fs");

    // =============================================================================
    // SECRETS
    // =============================================================================
    const databaseUrl = new sst.Secret("DatabaseUrl");
    const jwtSecret   = new sst.Secret("JwtSecret");
    const epsMerchantId = new sst.Secret("EpsMerchantId");
    const epsStoreId    = new sst.Secret("EpsStoreId");
    const epsUsername   = new sst.Secret("EpsUsername");
    const epsPassword   = new sst.Secret("EpsPassword");
    const epsHashKey    = new sst.Secret("EpsHashKey");
    const cloudFrontPrivateKey = new sst.Secret("CloudFrontPrivateKey");
    const metaConversionsApiToken = new sst.Secret("MetaConversionsApiToken");

    // =============================================================================
    // S3 BUCKET — private CSV folder files
    // Raw resources (not sst.aws.Bucket) so we can attach a single policy
    // that combines SSL enforcement + CloudFront-only access. AWS allows
    // exactly one bucket policy per bucket.
    // =============================================================================
    const folderBucket = new aws.s3.BucketV2("CfbdFoldersBucket", {});

    new aws.s3.BucketPublicAccessBlock("CfbdFoldersPublicAccessBlock", {
      bucket: folderBucket.id,
      blockPublicAcls: true,
      blockPublicPolicy: true,
      ignorePublicAcls: true,
      restrictPublicBuckets: true,
    });

    new aws.s3.BucketCorsConfigurationV2("CfbdFoldersCors", {
      bucket: folderBucket.id,
      corsRules: [
        {
          allowedMethods: ["PUT", "GET"],
          allowedOrigins: ["*"],
          allowedHeaders: ["*"],
          exposeHeaders: ["ETag"],
          maxAgeSeconds: 3600,
        },
      ],
    });

    // Make the raw bucket linkable to the Lambda so `Resource.CfbdFolders.name`
    // continues to work in functions/api/src/lib/s3.js.
    const linkableFolderBucket = new sst.Linkable("CfbdFolders", {
      properties: { name: folderBucket.bucket },
      include: [
        sst.aws.permission({
          actions: ["s3:*"],
          resources: [folderBucket.arn, $interpolate`${folderBucket.arn}/*`],
        }),
      ],
    });

    // =============================================================================
    // CLOUDFRONT for downloads — signed URLs, private S3 origin via OAC
    // =============================================================================
    const usEast1 = new aws.Provider("UsEast1", { region: "us-east-1" });

    // 1. Public key uploaded to CloudFront. Generated locally; pair lives at .cf-key/.
    const cdnPublicKey = new aws.cloudfront.PublicKey("CfbdCdnPubKey", {
      encodedKey: fs.readFileSync(".cf-key/public.pem", "utf-8"),
      comment: "ClientFinderBD CSV download signing key",
    });

    // 2. Group containing the public key — what CloudFront trusts to sign.
    const cdnKeyGroup = new aws.cloudfront.KeyGroup("CfbdCdnKeyGroup", {
      items: [cdnPublicKey.id],
    });

    // 3. OAC so CloudFront can read from a private S3 bucket without
    // making the bucket itself public.
    const cdnOac = new aws.cloudfront.OriginAccessControl("CfbdCdnOac", {
      description: "ClientFinderBD folder bucket OAC",
      originAccessControlOriginType: "s3",
      signingBehavior: "always",
      signingProtocol: "sigv4",
    });

    // 4. ACM cert for the CDN subdomain (us-east-1 — CloudFront requires this).
    const cdnCert = new aws.acm.Certificate(
      "CfbdCdnCert",
      {
        domainName: "cdn.clientfinder.publicpulse.com.bd",
        validationMethod: "DNS",
      },
      { provider: usEast1 }
    );

    const hostedZone = aws.route53.getZone({ name: "publicpulse.com.bd." });
    const cdnCertValidationRecord = new aws.route53.Record(
      "CfbdCdnCertValidation",
      {
        zoneId: hostedZone.then((z) => z.zoneId),
        name: cdnCert.domainValidationOptions.apply((o) => o[0].resourceRecordName!),
        type: cdnCert.domainValidationOptions.apply((o) => o[0].resourceRecordType!),
        records: [cdnCert.domainValidationOptions.apply((o) => o[0].resourceRecordValue!)],
        ttl: 60,
      }
    );
    const cdnCertValidation = new aws.acm.CertificateValidation(
      "CfbdCdnCertValidationDone",
      {
        certificateArn: cdnCert.arn,
        validationRecordFqdns: [cdnCertValidationRecord.fqdn],
      },
      { provider: usEast1 }
    );

    // 5. The distribution itself. Single behavior for all paths,
    // requires a signed URL (trustedKeyGroups), pulls from S3 via OAC.
    const cdn = new aws.cloudfront.Distribution(
      "CfbdCdn",
      {
        enabled: true,
        aliases: ["cdn.clientfinder.publicpulse.com.bd"],
        priceClass: "PriceClass_200", // includes Asia-Pacific edges
        origins: [
          {
            originId: "folder-bucket",
            domainName: folderBucket.bucketRegionalDomainName,
            originAccessControlId: cdnOac.id,
            s3OriginConfig: { originAccessIdentity: "" },
          },
        ],
        defaultCacheBehavior: {
          targetOriginId: "folder-bucket",
          viewerProtocolPolicy: "https-only",
          allowedMethods: ["GET", "HEAD"],
          cachedMethods: ["GET", "HEAD"],
          compress: true,
          trustedKeyGroups: [cdnKeyGroup.id],
          forwardedValues: {
            queryString: false,
            cookies: { forward: "none" },
          },
          minTtl: 0,
          defaultTtl: 86400,        // 1 day at edge — CSVs are immutable per code
          maxTtl: 60 * 60 * 24 * 30,
        },
        viewerCertificate: {
          acmCertificateArn: cdnCert.arn,
          sslSupportMethod: "sni-only",
          minimumProtocolVersion: "TLSv1.2_2021",
        },
        restrictions: { geoRestriction: { restrictionType: "none" } },
      },
      { dependsOn: [cdnCertValidation] }
    );

    // 6. Bucket policy — only this CloudFront distribution can read.
    new aws.s3.BucketPolicy("CfbdFoldersCdnPolicy", {
      bucket: folderBucket.bucket,
      policy: $util
        .all([folderBucket.arn, cdn.arn])
        .apply(([bucketArn, cdnArn]) =>
          JSON.stringify({
            Version: "2012-10-17",
            Statement: [
              {
                Sid: "DenyInsecureTransport",
                Effect: "Deny",
                Principal: "*",
                Action: "s3:*",
                Resource: [bucketArn, `${bucketArn}/*`],
                Condition: { Bool: { "aws:SecureTransport": "false" } },
              },
              {
                Sid: "AllowCloudFrontServicePrincipalRead",
                Effect: "Allow",
                Principal: { Service: "cloudfront.amazonaws.com" },
                Action: "s3:GetObject",
                Resource: `${bucketArn}/*`,
                Condition: { StringEquals: { "AWS:SourceArn": cdnArn } },
              },
            ],
          })
        ),
    });

    // 7. cdn.clientfinder.publicpulse.com.bd → CloudFront distribution.
    // SPF record on the clientfinder subdomain — outbound mail goes from
    // info@clientfinder.publicpulse.com.bd via Amazon SES. Without SPF, third
    // parties can spoof emails as us, which hurts deliverability and was
    // flagged by the SEO checkup tool. We also publish a DMARC record so
    // mailbox providers know how to handle failures.
    new aws.route53.Record("CfbdSpfRecord", {
      zoneId: hostedZone.then((z) => z.zoneId),
      name: "clientfinder.publicpulse.com.bd",
      type: "TXT",
      ttl: 3600,
      records: ["v=spf1 include:amazonses.com ~all"],
    });
    new aws.route53.Record("CfbdDmarcRecord", {
      zoneId: hostedZone.then((z) => z.zoneId),
      name: "_dmarc.clientfinder.publicpulse.com.bd",
      type: "TXT",
      ttl: 3600,
      records: ["v=DMARC1; p=none; rua=mailto:info@publicpulse.com.bd"],
    });

    new aws.route53.Record("CfbdCdnAliasIpv4", {
      zoneId: hostedZone.then((z) => z.zoneId),
      name: "cdn.clientfinder.publicpulse.com.bd",
      type: "A",
      aliases: [
        {
          name: cdn.domainName,
          zoneId: cdn.hostedZoneId,
          evaluateTargetHealth: false,
        },
      ],
    });
    new aws.route53.Record("CfbdCdnAliasIpv6", {
      zoneId: hostedZone.then((z) => z.zoneId),
      name: "cdn.clientfinder.publicpulse.com.bd",
      type: "AAAA",
      aliases: [
        {
          name: cdn.domainName,
          zoneId: cdn.hostedZoneId,
          evaluateTargetHealth: false,
        },
      ],
    });

    // =============================================================================
    // API
    // =============================================================================
    const api = new sst.aws.Function("CfbdApi", {
      handler: "functions/api/src/index.handler",
      runtime: "nodejs20.x",
      memory: "512 MB",
      timeout: "30 seconds",
      url: { cors: false },
      environment: {
        NODE_ENV: $app.stage === "prod" ? "production" : "development",
        STAGE: $app.stage,
        SES_REGION: "ap-southeast-1",
        SES_FROM_EMAIL: "info@clientfinder.publicpulse.com.bd",
        SES_FROM_NAME: "ClientFinderBD",
        SES_REPLY_TO: "info@publicpulse.com.bd",
        EPS_IS_SANDBOX: $app.stage === "prod" ? "false" : "true",
        SITE_URL: "https://clientfinder.publicpulse.com.bd",
        CDN_DOMAIN: "cdn.clientfinder.publicpulse.com.bd",
        CDN_KEY_PAIR_ID: cdnPublicKey.id,
        META_PIXEL_ID: "961831526820800",
      },
      link: [
        linkableFolderBucket,
        databaseUrl,
        jwtSecret,
        epsMerchantId,
        epsStoreId,
        epsUsername,
        epsPassword,
        epsHashKey,
        cloudFrontPrivateKey,
        metaConversionsApiToken,
      ],
      permissions: [
        { actions: ["ses:SendEmail", "ses:SendRawEmail"], resources: ["*"] },
      ],
    });

    // =============================================================================
    // CLOUDFRONT for the API — fronts the Lambda Function URL with our own
    // domain (api.clientfinder.publicpulse.com.bd). Stops leaking the raw
    // *.lambda-url.on.aws hostname to the browser, lets us swap regions
    // without breaking the frontend, and puts the API on the same parent
    // domain as the site so cookies become first-party.
    // =============================================================================
    const apiCert = new aws.acm.Certificate(
      "CfbdApiCert",
      {
        domainName: "api.clientfinder.publicpulse.com.bd",
        validationMethod: "DNS",
      },
      { provider: usEast1 }
    );

    const apiCertValidationRecord = new aws.route53.Record(
      "CfbdApiCertValidation",
      {
        zoneId: hostedZone.then((z) => z.zoneId),
        name: apiCert.domainValidationOptions.apply((o) => o[0].resourceRecordName!),
        type: apiCert.domainValidationOptions.apply((o) => o[0].resourceRecordType!),
        records: [apiCert.domainValidationOptions.apply((o) => o[0].resourceRecordValue!)],
        ttl: 60,
      }
    );
    const apiCertValidation = new aws.acm.CertificateValidation(
      "CfbdApiCertValidationDone",
      {
        certificateArn: apiCert.arn,
        validationRecordFqdns: [apiCertValidationRecord.fqdn],
      },
      { provider: usEast1 }
    );

    // Lambda Function URL comes back as `https://<id>.lambda-url.<region>.on.aws/`.
    // CloudFront origins want a bare hostname.
    const apiOriginDomain = api.url.apply((u) =>
      u.replace(/^https?:\/\//, "").replace(/\/$/, "")
    );

    const apiCdn = new aws.cloudfront.Distribution(
      "CfbdApiCdn",
      {
        enabled: true,
        aliases: ["api.clientfinder.publicpulse.com.bd"],
        priceClass: "PriceClass_200",
        httpVersion: "http2and3",
        origins: [
          {
            originId: "lambda-url",
            domainName: apiOriginDomain,
            customOriginConfig: {
              httpPort: 80,
              httpsPort: 443,
              originProtocolPolicy: "https-only",
              originSslProtocols: ["TLSv1.2"],
            },
          },
        ],
        defaultCacheBehavior: {
          targetOriginId: "lambda-url",
          viewerProtocolPolicy: "redirect-to-https",
          allowedMethods: ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"],
          cachedMethods: ["GET", "HEAD"],
          compress: true,
          // Managed: CachingDisabled — API responses are dynamic, no edge cache.
          cachePolicyId: "4135ea2d-6df8-44a3-9df3-4b5a84be39ad",
          // Managed: AllViewerExceptHostHeader — forward everything (cookies,
          // Authorization, query) but strip Host so Lambda URL accepts it.
          originRequestPolicyId: "b689b0a8-53d0-40ab-baf2-68738e2966ac",
        },
        viewerCertificate: {
          acmCertificateArn: apiCert.arn,
          sslSupportMethod: "sni-only",
          minimumProtocolVersion: "TLSv1.2_2021",
        },
        restrictions: { geoRestriction: { restrictionType: "none" } },
      },
      { dependsOn: [apiCertValidation] }
    );

    new aws.route53.Record("CfbdApiAliasIpv4", {
      zoneId: hostedZone.then((z) => z.zoneId),
      name: "api.clientfinder.publicpulse.com.bd",
      type: "A",
      aliases: [
        {
          name: apiCdn.domainName,
          zoneId: apiCdn.hostedZoneId,
          evaluateTargetHealth: false,
        },
      ],
    });
    new aws.route53.Record("CfbdApiAliasIpv6", {
      zoneId: hostedZone.then((z) => z.zoneId),
      name: "api.clientfinder.publicpulse.com.bd",
      type: "AAAA",
      aliases: [
        {
          name: apiCdn.domainName,
          zoneId: apiCdn.hostedZoneId,
          evaluateTargetHealth: false,
        },
      ],
    });

    const apiPublicUrl = "https://api.clientfinder.publicpulse.com.bd";

    // =============================================================================
    // FRONTEND
    // =============================================================================
    // CloudFront response-headers policy — adds HSTS + a few standard
    // hardening headers. Lives in us-east-1 because CloudFront only
    // accepts global resources from that region.
    const webSecurityHeaders = new aws.cloudfront.ResponseHeadersPolicy("CfbdWebSecurityHeaders", {
      name: `cfbd-web-${$app.stage}-security-headers`,
      comment: "HSTS + security hardening for the static site",
      securityHeadersConfig: {
        strictTransportSecurity: {
          override: true,
          accessControlMaxAgeSec: 63072000, // 2 years
          includeSubdomains: true,
          preload: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { override: true, frameOption: "SAMEORIGIN" },
        referrerPolicy: { override: true, referrerPolicy: "strict-origin-when-cross-origin" },
        xssProtection: { override: true, modeBlock: true, protection: true },
      },
    }, { provider: usEast1 });

    const web = new sst.aws.StaticSite("CfbdWeb", {
      path: "apps/web",
      build: { command: "npm run build", output: "dist" },
      environment: { VITE_API_URL: apiPublicUrl },
      domain: {
        name: "clientfinder.publicpulse.com.bd",
        // Canonicalize: www.clientfinder.publicpulse.com.bd 301-redirects to
        // the apex. Fixes the SEO Checkup URL canonicalization warning. SST
        // wires the Route53 alias + CloudFront redirect rule automatically.
        redirects: ["www.clientfinder.publicpulse.com.bd"],
        dns: sst.aws.dns(),
      },
      transform: {
        cdn: (args) => {
          args.defaultCacheBehavior = $output(args.defaultCacheBehavior).apply((b) => ({
            ...b,
            responseHeadersPolicyId: webSecurityHeaders.id,
          }));
        },
      },
    });

    return {
      apiUrl:        apiPublicUrl,
      apiOriginUrl:  api.url, // raw Lambda URL, kept for debugging only
      webUrl:        web.url,
      cdnUrl:        "https://cdn.clientfinder.publicpulse.com.bd",
      bucketName:    folderBucket.bucket,
    };
  },
});

import { S3Client, PutObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getSignedUrl as getCloudFrontSignedUrl } from '@aws-sdk/cloudfront-signer';
import { Resource } from 'sst';

const s3 = new S3Client({});
const BUCKET = () => Resource.CfbdFolders.name;

// Customer-facing download filename brand. Override per environment via the
// DOWNLOAD_BRAND env var. Used as a Content-Disposition prefix so a download
// of CFBD07 lands on the customer's disk as "Upwork-Fiverr-Client-List-CFBD07.csv".
export const DOWNLOAD_BRAND = process.env.DOWNLOAD_BRAND || 'Upwork-Fiverr-Client-List';

export async function getFolderMetadata(folderCode) {
  const key = `folders/${folderCode}.csv`;
  try {
    const r = await s3.send(new HeadObjectCommand({ Bucket: BUCKET(), Key: key }));
    return { exists: true, size: r.ContentLength, lastModified: r.LastModified, key };
  } catch (err) {
    if (err.name === 'NotFound') return { exists: false };
    throw err;
  }
}

/**
 * Generate a CloudFront signed download URL for the customer.
 * Uses the CloudFront key pair (CDN_KEY_PAIR_ID + CloudFrontPrivateKey secret)
 * — files served from the cdn.clientfinder.publicpulse.com.bd edge.
 * No 7-day cap (S3 SigV4 limit doesn't apply); we still use a few days so
 * shared links don't leak indefinitely.
 */
export async function generateDownloadUrl(folderCode, ttlSeconds = 14 * 24 * 60 * 60) {
  const url = `https://${process.env.CDN_DOMAIN}/folders/${folderCode}.csv`;
  return getCloudFrontSignedUrl({
    url,
    keyPairId: process.env.CDN_KEY_PAIR_ID,
    privateKey: Resource.CloudFrontPrivateKey.value,
    dateLessThan: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
  });
}

/**
 * Generate signed UPLOAD URL for admin.
 * Frontend uploads directly to S3, bypassing Lambda 6 MB body limit.
 * URL valid for 5 minutes. Bakes in a branded Content-Disposition so the
 * customer's download lands as "Upwork-Fiverr-Client-List-{code}.csv"
 * instead of the raw internal code. The frontend MUST send the same
 * `Content-Type` and `Content-Disposition` headers it receives back here
 * — they are part of the signature.
 */
export async function generateUploadUrl(folderCode) {
  const key = `folders/${folderCode}.csv`;
  const contentDisposition = `attachment; filename="${DOWNLOAD_BRAND}-${folderCode}.csv"`;
  const url = await getSignedUrl(s3, new PutObjectCommand({
    Bucket: BUCKET(),
    Key: key,
    ContentType: 'text/csv',
    ContentDisposition: contentDisposition,
  }), { expiresIn: 300 });
  return { url, key, contentDisposition };
}

export async function deleteFolderCsv(folderCode) {
  const key = `folders/${folderCode}.csv`;
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET(), Key: key }));
}

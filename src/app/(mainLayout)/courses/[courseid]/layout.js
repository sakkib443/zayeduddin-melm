import { API_BASE_URL } from "@/config/api";

// ===================================================================
// Course Details - Share / SEO metadata
// WhatsApp, Facebook, Messenger ইত্যাদিতে link share করলে প্রতিটা course-এর
// নিজের title, short description আর thumbnail দেখাবে।
// Admin panel-এর course-এর Meta Title / Meta Description থাকলে সেটা আগে নেবে,
// না থাকলে title আর short description।
// ===================================================================

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.zayeduddin.com";
const FALLBACK_DESCRIPTION =
    "Explore professional courses at ejobs it - web development, digital marketing, graphics design and more.";

const isObjectId = (value) => /^[a-f0-9]{24}$/i.test(value);

const toPlainText = (text = "", max = 200) => {
    const plain = String(text).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return plain.length > max ? `${plain.slice(0, max - 1).trim()}…` : plain;
};

async function getCourse(courseid) {
    const path = isObjectId(courseid)
        ? `/courses/${courseid}`
        : `/courses/slug/${encodeURIComponent(courseid)}`;
    try {
        // ৫ মিনিট cache, যাতে প্রতিটা share preview-তে backend call না হয়
        const res = await fetch(`${API_BASE_URL}${path}`, { next: { revalidate: 300 } });
        if (!res.ok) return null;
        const json = await res.json();
        return json?.data || null;
    } catch {
        return null;
    }
}

export async function generateMetadata({ params }) {
    const { courseid } = await params;
    const course = await getCourse(courseid);

    if (!course) {
        return { title: "Courses", description: FALLBACK_DESCRIPTION };
    }

    const title = course.metaTitle?.trim() || course.title;
    const description = toPlainText(
        course.metaDescription?.trim() ||
            course.shortDescription?.trim() ||
            course.description ||
            FALLBACK_DESCRIPTION
    );
    const image = course.thumbnail || course.bannerImage;
    const url = `${SITE_URL}/courses/${courseid}`;

    return {
        title: { absolute: `${title} | Zayed Uddin` },
        description,
        alternates: { canonical: url },
        openGraph: {
            type: "website",
            siteName: "Zayed Uddin",
            url,
            title,
            description,
            ...(image ? { images: [{ url: image, alt: title }] } : {}),
        },
        twitter: {
            card: image ? "summary_large_image" : "summary",
            title,
            description,
            ...(image ? { images: [image] } : {}),
        },
    };
}

export default function CourseDetailsLayout({ children }) {
    return children;
}

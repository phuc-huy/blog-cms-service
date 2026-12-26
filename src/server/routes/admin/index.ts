import { Hono } from "hono"
import { adminAssetRoutes } from "./assets"
import { adminCategoryRoutes } from "./categories"
import { adminCommunityRoutes } from "./community"
import { adminDomainRoutes } from "./domains"
import { adminPostRoutes } from "./posts"
import { adminRedirectRoutes } from "./redirects"
import { adminStatsRoutes } from "./stats"
import { adminUserRoutes } from "./users"

export const adminRoutes = new Hono()

adminRoutes.route("/", adminStatsRoutes)
adminRoutes.route("/", adminCommunityRoutes)
adminRoutes.route("/", adminAssetRoutes)
adminRoutes.route("/domain", adminDomainRoutes)
adminRoutes.route("/category", adminCategoryRoutes)
adminRoutes.route("/post", adminPostRoutes)
adminRoutes.route("/users", adminUserRoutes)
adminRoutes.route("/redirects", adminRedirectRoutes)

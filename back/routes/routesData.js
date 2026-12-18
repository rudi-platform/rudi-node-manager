// -------------------------------------------------------------------------------------------------
// External dependencies
// -------------------------------------------------------------------------------------------------
import express from 'express'

// -------------------------------------------------------------------------------------------------
// Internal dependencies
// -------------------------------------------------------------------------------------------------

import {
  attachCatalogOrganization,
  detachCatalogOrganization,
  getCatalogVersion,
  getEnum,
  getLicences,
  getPortalOrg,
  getThemeByLang,
  searchPortalOrganizationsCatalog,
  refreshPortalOrg,
  syncPortalOrgLogos,
  testPortalConnection,
} from '../controllers/dataController.js'
import { expressErrorHandler } from '../controllers/errorHandler.js'
import {
  deleteObject,
  deleteObjects,
  getCatalogLogs,
  getCounts,
  getObjectById,
  getObjectList,
  postObject,
  putObject,
  searchObjects,
} from '../controllers/genericController.js'
import { ROLE_ADMIN, ROLE_EDIT } from '../database/scripts/databaseConstants.js'
import { checkRolePerm } from '../utils/roleCheck.js'
import { uuidv4 } from '../utils/utils.js'

// -------------------------------------------------------------------------------------------------
// Routing
// -------------------------------------------------------------------------------------------------

// Proxy for the Catalog API
export const catalogApi = new express.Router()

catalogApi.get('/uuid', (req, reply) => reply.status(200).send(uuidv4(req.query?.nb)))
catalogApi.get('/version', getCatalogVersion)
catalogApi.get('/enum/themes/:lang', getThemeByLang)
catalogApi.get('/enum/themes', getThemeByLang)
catalogApi.get('/enum', getEnum)
catalogApi.get('/licences', getLicences)
catalogApi.get(`/logs`, getCatalogLogs)

catalogApi.get('/portal/test', testPortalConnection)

catalogApi.post(`/portal/organizations/logos`, syncPortalOrgLogos)
catalogApi.get(`/portal/organizations/:id/:act`, getPortalOrg)
catalogApi.get(`/portal/organizations/:id`, refreshPortalOrg)
catalogApi.get(`/portal/organizations`, searchPortalOrganizationsCatalog)
catalogApi.post(`/portal/attach/organizations/:id`, checkRolePerm([ROLE_EDIT, ROLE_ADMIN]), attachCatalogOrganization)
catalogApi.post(`/portal/detach/organizations/:id`, checkRolePerm([ROLE_EDIT, ROLE_ADMIN]), detachCatalogOrganization)

// TODO : propagate res.status
catalogApi.get(`/counts`, getCounts)
catalogApi.get(`/:objectType/search`, searchObjects)
catalogApi.get(`/:objectType/:id`, getObjectById)
catalogApi.get(`/:objectType`, getObjectList)
catalogApi.post(`/:objectType`, checkRolePerm([ROLE_EDIT, ROLE_ADMIN]), postObject)
catalogApi.put(`/:objectType`, checkRolePerm([ROLE_EDIT, ROLE_ADMIN]), putObject)
catalogApi.delete(`/:objectType/:id`, checkRolePerm([ROLE_EDIT, ROLE_ADMIN]), deleteObject)
catalogApi.delete(`/:objectType`, checkRolePerm([ROLE_EDIT, ROLE_ADMIN]), deleteObjects)
catalogApi.use((err, req, reply, next) => expressErrorHandler(err, req, reply, next))

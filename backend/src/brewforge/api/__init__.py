from brewforge.api.auth import AuthController
from brewforge.api.brewery import BreweryController, SuppliersController
from brewforge.api.brews import BrewsController
from brewforge.api.calculators import CalculatorsController
from brewforge.api.calendar import CalendarController
from brewforge.api.crm import CrmController
from brewforge.api.dashboard import DashboardController
from brewforge.api.equipment import EquipmentController
from brewforge.api.health import HealthController
from brewforge.api.ingredients import IngredientsController
from brewforge.api.mcp import McpController
from brewforge.api.public import PublicController
from brewforge.api.recipes import RecipesController
from brewforge.api.system import SystemController
from brewforge.api.tastings import TastingsController

__all__ = [
    "AuthController",
    "BreweryController",
    "BrewsController",
    "CalculatorsController",
    "CalendarController",
    "CrmController",
    "DashboardController",
    "EquipmentController",
    "HealthController",
    "IngredientsController",
    "McpController",
    "PublicController",
    "RecipesController",
    "SuppliersController",
    "SystemController",
    "TastingsController",
]
